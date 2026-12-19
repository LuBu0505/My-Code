"""
JSON 文件存储实现（分片版）

数据结构：
  {JSON_DATA_DIR}/
    users.json              ← 所有用户
    _meta.json              ← 自增 ID 计数器
    stories_index.json      ← 轻量索引：每条故事约 50 字节，全量内存加载
    stories/
      shard_000.json        ← 第 0 片：最多 SHARD_SIZE 条完整故事（含 media_files）
      shard_001.json        ← 第 1 片
      ...

分片规则：
  shard_no = (story_id - 1) // SHARD_SIZE
  文件名  = stories/shard_{shard_no:03d}.json
  这样分片号永远不会因删除而漂移，每条故事的分片号由其 ID 永久决定。

索引条目（stories_index.json 中的每项）：
  {
    "id":          <int>,
    "user_id":     <int>,
    "shard_no":    <int>,
    "happened_at": <str>,   ← 用于排序/筛选
    "category":   <str|null>,
    "title":       <str|null>,
    "created_at":  <str>
  }

读写策略：
  - 列表/筛选/分页：只读 stories_index.json（快，小）
  - 读取单条完整故事：读对应 shard 文件
  - 新增/修改/删除：同时更新 index 文件 + 对应 shard 文件
  - 并发锁：index 和每个 shard 各有独立 asyncio.Lock
"""

import os
import json
import asyncio
from datetime import datetime
from typing import Any, Dict, List, Optional

from app.storage.base import UserRepository, StoryRepository
from app.core.config import settings


# ─────────────────────────────────────────────────────────
# 常量
# ─────────────────────────────────────────────────────────
SHARD_SIZE = 100          # 每片最多保存故事数（按 story_id 分配，而非按数量）
SHARD_DIR  = "stories"    # data/ 下的子目录名


# ─────────────────────────────────────────────────────────
# 底层 JSON 文件读写（带锁，防止并发写冲突）
# ─────────────────────────────────────────────────────────
_locks: Dict[str, asyncio.Lock] = {}


def _lock_for(key: str) -> asyncio.Lock:
    if key not in _locks:
        _locks[key] = asyncio.Lock()
    return _locks[key]


def _data_path(filename: str) -> str:
    os.makedirs(settings.resolved_json_data_dir, exist_ok=True)
    return os.path.join(settings.resolved_json_data_dir, filename)


def _shard_path(shard_no: int) -> str:
    """返回分片文件的绝对路径，自动创建子目录"""
    shard_dir = os.path.join(settings.resolved_json_data_dir, SHARD_DIR)
    os.makedirs(shard_dir, exist_ok=True)
    return os.path.join(shard_dir, f"shard_{shard_no:03d}.json")


def _shard_no_for(story_id: int) -> int:
    """根据 story_id 计算所在分片号（永久稳定）"""
    return (story_id - 1) // SHARD_SIZE


def _read_json(filename: str, default=None):
    path = _data_path(filename)
    if not os.path.exists(path):
        return default if default is not None else {}
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, ValueError):
        # 空文件或损坏的 JSON，返回默认值
        return default if default is not None else {}


def _read_shard(shard_no: int) -> Dict[str, Any]:
    """读取分片文件，返回 {story_id_str: story_dict}"""
    path = _shard_path(shard_no)
    if not os.path.exists(path):
        return {}
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, ValueError):
        # 空文件或损坏的分片文件，返回空字典
        return {}


def _write_shard(shard_no: int, data: Dict[str, Any]):
    """写入分片文件（先写临时文件再原子替换，防止写入中断产生空文件）"""
    path = _shard_path(shard_no)
    tmp_path = str(path) + ".tmp"
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)
    except Exception:
        # 写入失败时清理临时文件
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise


def _write_json(filename: str, data):
    path = _data_path(filename)
    tmp_path = str(path) + ".tmp"
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)
    except Exception:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise


def _read_index() -> List[Dict]:
    """读取索引文件，返回索引条目列表"""
    return _read_json("stories_index.json", [])


def _write_index(index: List[Dict]):
    _write_json("stories_index.json", index)


def _next_id(entity: str) -> int:
    """获取并递增自增 ID"""
    meta = _read_json("_meta.json", {"user_next_id": 1, "story_next_id": 1, "media_next_id": 1})
    key = f"{entity}_next_id"
    current = meta.get(key, 1)
    meta[key] = current + 1
    _write_json("_meta.json", meta)
    return current


def _now_iso() -> str:
    return datetime.utcnow().isoformat()


# ─────────────────────────────────────────────────────────
# JSON 用户仓库（与原来相同，无分片）
# ─────────────────────────────────────────────────────────
class JsonUserRepository(UserRepository):

    async def get_by_id(self, user_id: int) -> Optional[Dict]:
        async with _lock_for("users.json"):
            users: list = _read_json("users.json", [])
            for u in users:
                if u["id"] == user_id:
                    return u
            return None

    async def get_by_openid(self, openid: str) -> Optional[Dict]:
        async with _lock_for("users.json"):
            users: list = _read_json("users.json", [])
            for u in users:
                if u["openid"] == openid:
                    return u
            return None

    async def create(
        self,
        openid: str,
        unionid: Optional[str] = None,
        nickname: Optional[str] = None,
        avatar_url: Optional[str] = None,
    ) -> Dict:
        async with _lock_for("users.json"):
            users: list = _read_json("users.json", [])
            new_user = {
                "id": _next_id("user"),
                "openid": openid,
                "unionid": unionid,
                "nickname": nickname,
                "avatar_url": avatar_url,
                "is_active": True,
                "created_at": _now_iso(),
                "updated_at": _now_iso(),
            }
            users.append(new_user)
            _write_json("users.json", users)
            return new_user

    async def update(self, user_id: int, **fields) -> Optional[Dict]:
        async with _lock_for("users.json"):
            users: list = _read_json("users.json", [])
            for u in users:
                if u["id"] == user_id:
                    for k, v in fields.items():
                        if v is not None:
                            u[k] = v
                    u["updated_at"] = _now_iso()
                    _write_json("users.json", users)
                    return u
            return None


# ─────────────────────────────────────────────────────────
# 辅助：从完整故事构建索引条目
# ─────────────────────────────────────────────────────────
def _make_index_entry(story: Dict) -> Dict:
    return {
        "id":          story["id"],
        "user_id":     story["user_id"],
        "shard_no":    _shard_no_for(story["id"]),
        "happened_at": story.get("happened_at", ""),
        "category":    story.get("category"),
        "title":       story.get("title"),
        "created_at":  story.get("created_at", ""),
    }


# ─────────────────────────────────────────────────────────
# JSON 故事仓库（分片版）
# ─────────────────────────────────────────────────────────
class JsonStoryRepository(StoryRepository):

    # ── 创建故事 ─────────────────────────────────────────
    async def create(self, user_id: int, data: Dict[str, Any]) -> Dict:
        # index 锁 + 对应 shard 锁（顺序固定，防止死锁）
        story_id = _next_id("story")
        shard_no = _shard_no_for(story_id)

        async with _lock_for("stories_index.json"):
            async with _lock_for(f"shard_{shard_no}"):
                now = _now_iso()
                new_story = {
                    "id":            story_id,
                    "user_id":       user_id,
                    "title":         data.get("title"),
                    "description":   data.get("description"),
                    "happened_at":   data.get("happened_at", now),
                    "latitude":      data.get("latitude"),
                    "longitude":     data.get("longitude"),
                    "location_name": data.get("location_name"),
                    "address":       data.get("address"),
                    "tags":          data.get("tags", []),
                    "category":      data.get("category"),
                    "rich_content":  data.get("rich_content"),
                    "created_at":    now,
                    "updated_at":    now,
                    "media_files":   [],
                }

                # 写入分片
                shard = _read_shard(shard_no)
                shard[str(story_id)] = new_story
                _write_shard(shard_no, shard)

                # 更新索引
                index = _read_index()
                index.append(_make_index_entry(new_story))
                _write_index(index)

        return new_story

    # ── 读取单条故事（完整，含 media_files）─────────────
    async def get_by_id(self, story_id: int, user_id: int) -> Optional[Dict]:
        shard_no = _shard_no_for(story_id)
        async with _lock_for(f"shard_{shard_no}"):
            shard = _read_shard(shard_no)
            story = shard.get(str(story_id))
            if story and story["user_id"] == user_id:
                return story
            return None

    # ── 列表/筛选/分页（只读索引）────────────────────────
    async def list_stories(
        self,
        user_id: int,
        page: int = 1,
        page_size: int = 10,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        year: Optional[int] = None,
        month: Optional[int] = None,
        category: Optional[str] = None,
    ) -> Dict[str, Any]:
        async with _lock_for("stories_index.json"):
            index = _read_index()

        # 过滤当前用户
        result = [e for e in index if e["user_id"] == user_id]

        # 年/月筛选（基于索引中的 happened_at）
        if year or month:
            filtered = []
            for e in result:
                try:
                    dt = datetime.fromisoformat(e["happened_at"])
                    if year and dt.year != year:
                        continue
                    if month and dt.month != month:
                        continue
                    filtered.append(e)
                except (ValueError, TypeError):
                    pass
            result = filtered

        # 分类筛选
        if category:
            result = [e for e in result if e.get("category") == category]

        # 排序（索引中包含 happened_at / created_at）
        reverse = sort_order == "desc"
        sort_field = sort_by if sort_by in ("happened_at", "created_at") else "created_at"
        result.sort(key=lambda e: e.get(sort_field, ""), reverse=reverse)

        total = len(result)
        start = (page - 1) * page_size
        page_entries = result[start: start + page_size]

        # 按分片批量加载完整故事（最小化磁盘 IO）
        shard_ids: Dict[int, List[int]] = {}
        for e in page_entries:
            shard_ids.setdefault(e["shard_no"], []).append(e["id"])

        items: List[Dict] = []
        for shard_no, ids in shard_ids.items():
            async with _lock_for(f"shard_{shard_no}"):
                shard = _read_shard(shard_no)
            for sid in ids:
                story = shard.get(str(sid))
                if story:
                    items.append(story)

        # 恢复原有排序顺序（因为分片加载顺序不定）
        id_order = {e["id"]: i for i, e in enumerate(page_entries)}
        items.sort(key=lambda s: id_order.get(s["id"], 0))

        return {"total": total, "items": items}

    # ── 更新故事 ─────────────────────────────────────────
    async def update(self, story_id: int, user_id: int, data: Dict[str, Any]) -> Optional[Dict]:
        shard_no = _shard_no_for(story_id)
        async with _lock_for("stories_index.json"):
            async with _lock_for(f"shard_{shard_no}"):
                shard = _read_shard(shard_no)
                story = shard.get(str(story_id))
                if not story or story["user_id"] != user_id:
                    return None

                for k, v in data.items():
                    if v is not None and k not in ("id", "user_id", "created_at", "media_files"):
                        story[k] = v
                story["updated_at"] = _now_iso()

                shard[str(story_id)] = story
                _write_shard(shard_no, shard)

                # 同步更新索引（happened_at / category / title 可能变化）
                index = _read_index()
                for e in index:
                    if e["id"] == story_id and e["user_id"] == user_id:
                        e.update(_make_index_entry(story))
                        break
                _write_index(index)

        return story

    # ── 删除故事 ─────────────────────────────────────────
    async def delete(self, story_id: int, user_id: int) -> bool:
        shard_no = _shard_no_for(story_id)
        async with _lock_for("stories_index.json"):
            async with _lock_for(f"shard_{shard_no}"):
                shard = _read_shard(shard_no)
                story = shard.get(str(story_id))
                if not story or story["user_id"] != user_id:
                    return False

                del shard[str(story_id)]
                _write_shard(shard_no, shard)

                # 从索引中删除
                index = _read_index()
                index = [e for e in index if not (e["id"] == story_id and e["user_id"] == user_id)]
                _write_index(index)

        return True

    # ── 新增媒体文件 ─────────────────────────────────────
    async def add_media(
        self,
        story_id: Optional[int],
        user_id: int,
        media_data: Dict[str, Any],
    ) -> Dict:
        now = _now_iso()
        new_media = {
            "id":             _next_id("media"),
            "story_id":       story_id,
            "file_type":      media_data.get("file_type", "photo"),
            "original_name":  media_data.get("original_name"),
            "file_path":      media_data.get("file_path"),
            "file_url":       media_data.get("file_url"),
            "thumbnail_url":  media_data.get("thumbnail_url"),
            "file_size":      media_data.get("file_size"),
            "width":          media_data.get("width"),
            "height":         media_data.get("height"),
            "duration":       media_data.get("duration"),
            "sort_order":     media_data.get("sort_order", 0),
            "created_at":     now,
        }

        if story_id is not None:
            shard_no = _shard_no_for(story_id)
            async with _lock_for(f"shard_{shard_no}"):
                shard = _read_shard(shard_no)
                story = shard.get(str(story_id))
                if story and story["user_id"] == user_id:
                    story.setdefault("media_files", []).append(new_media)
                    shard[str(story_id)] = story
                    _write_shard(shard_no, shard)

        return new_media

    # ── 统计数据 ─────────────────────────────────────────
    async def get_stats(self, user_id: int) -> Dict[str, Any]:
        # 先从索引获取用户故事列表，再按分片批量加载完整数据
        async with _lock_for("stories_index.json"):
            index = _read_index()

        user_entries = [e for e in index if e["user_id"] == user_id]
        total_stories = len(user_entries)

        # 按分片分组，批量读取
        shard_ids: Dict[int, List[int]] = {}
        for e in user_entries:
            shard_ids.setdefault(e["shard_no"], []).append(e["id"])

        total_photos = 0
        total_videos = 0
        locations: set = set()
        month_counter: Dict[str, int] = {}

        for shard_no, ids in shard_ids.items():
            async with _lock_for(f"shard_{shard_no}"):
                shard = _read_shard(shard_no)
            for sid in ids:
                story = shard.get(str(sid))
                if not story:
                    continue
                for m in story.get("media_files", []):
                    if m.get("file_type") == "photo":
                        total_photos += 1
                    elif m.get("file_type") == "video":
                        total_videos += 1
                if story.get("location_name"):
                    locations.add(story["location_name"])
                try:
                    dt = datetime.fromisoformat(story["happened_at"])
                    key = f"{dt.year}-{dt.month:02d}"
                    month_counter[key] = month_counter.get(key, 0) + 1
                except (ValueError, TypeError):
                    pass

        month_stats = [
            {"year": int(k.split("-")[0]), "month": int(k.split("-")[1]), "count": v}
            for k, v in sorted(month_counter.items(), reverse=True)
        ]

        return {
            "total_stories":   total_stories,
            "total_photos":    total_photos,
            "total_videos":    total_videos,
            "total_locations": len(locations),
            "month_stats":     month_stats,
        }
