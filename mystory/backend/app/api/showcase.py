"""
故事展示功能路由

提供时间线筛选、分类过滤、故事线播放等功能
"""

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from pydantic import BaseModel

from app.storage import get_story_repo
from app.storage.base import StoryRepository
from app.core.security import get_current_user
from app.core.thumbnail import ensure_story_thumbnails as _ensure_thumbnails

router = APIRouter(prefix="/showcase", tags=["故事展示"])


# ─────────────────────────────────────────────────────────
# 请求/响应模型
# ─────────────────────────────────────────────────────────

class TimeRangeFilter(BaseModel):
    """时间段筛选"""
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    preset: Optional[str] = None  # "1d", "3d", "7d", "15d", "30d", "custom"


class StoryFilter(BaseModel):
    """故事筛选条件"""
    time_range: Optional[TimeRangeFilter] = None
    categories: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    has_video: Optional[bool] = None
    has_photos: Optional[bool] = None
    limit: int = 50
    offset: int = 0


class StoryForShowcase(BaseModel):
    """展示用的故事数据（精简版）"""
    id: int
    title: Optional[str]
    description: Optional[str]
    category: Optional[str]
    tags: List[str]
    happened_at: datetime
    media_files: List[Dict[str, Any]]
    rich_content: Optional[str]
    duration_estimate: int  # 预估展示时长（秒）


class TimelineResponse(BaseModel):
    """时间线响应"""
    stories: List[StoryForShowcase]
    total: int
    time_range_start: datetime
    time_range_end: datetime
    categories_summary: Dict[str, int]  # 分类统计


class BGMInfo(BaseModel):
    """背景音乐信息"""
    id: str
    name: str
    url: str
    duration: int  # 秒
    file_size: int  # 字节


# ─────────────────────────────────────────────────────────
# 辅助函数
# ─────────────────────────────────────────────────────────

def calculate_preset_dates(preset: str) -> tuple[datetime, datetime]:
    """根据预设计算时间范围"""
    now = datetime.utcnow()
    
    if preset == "1d":
        start_date = now - timedelta(days=1)
    elif preset == "3d":
        start_date = now - timedelta(days=3)
    elif preset == "7d":
        start_date = now - timedelta(days=7)
    elif preset == "15d":
        start_date = now - timedelta(days=15)
    elif preset == "30d":
        start_date = now - timedelta(days=30)
    else:
        # 默认最近30天
        start_date = now - timedelta(days=30)
    
    return start_date, now


def estimate_story_duration(story: Dict[str, Any]) -> int:
    """预估故事展示时长"""
    base_duration = 5  # 基础展示时间
    
    # 根据媒体类型调整
    media_files = story.get("media_files", [])
    if media_files:
        for media in media_files:
            if media.get("file_type") == "video":
                duration = media.get("duration") or 0
                if duration > 0:
                    return duration + 2  # 视频时长 + 转场时间
    
    # 根据文字内容调整
    description = story.get("description") or ""
    rich_content = story.get("rich_content") or ""

    text_length = len(description) + len(rich_content)
    if text_length > 500:
        base_duration += 8
    elif text_length > 200:
        base_duration += 5
    elif text_length > 50:
        base_duration += 3
    
    return base_duration


def _parse_dt(value: Any) -> Optional[datetime]:
    """把可能为 ISO 字符串的时间字段转成 datetime，解析失败返回 None"""
    if isinstance(value, datetime):
        return value
    if isinstance(value, str) and value:
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            return None
    return None


async def _load_all_stories(story_repo: StoryRepository, user_id: int) -> List[Dict[str, Any]]:
    """分页拉取某用户的全部故事（仓库层没有多维筛选接口，这里在内存里做筛选）"""
    all_stories: List[Dict[str, Any]] = []
    page = 1
    page_size = 100
    while True:
        result = await story_repo.list_stories(user_id=user_id, page=page, page_size=page_size)
        items = result.get("items", [])
        total = result.get("total", len(items))
        all_stories.extend(items)
        if not items or len(all_stories) >= total:
            break
        page += 1
    return all_stories


def _match_filters(story: Dict[str, Any], filters: List[tuple]) -> bool:
    """判断一条故事是否满足全部筛选条件"""
    media_files = story.get("media_files") or []
    has_video = any(m.get("file_type") == "video" for m in media_files)
    has_photos = any(m.get("file_type") != "video" for m in media_files)
    happened_at = _parse_dt(story.get("happened_at"))
    tags = story.get("tags") or []

    for key, value in filters:
        if key == "happened_at_gte":
            if not happened_at or happened_at < _parse_dt(value):
                return False
        elif key == "happened_at_lte":
            if not happened_at or happened_at > _parse_dt(value):
                return False
        elif key == "categories":
            if story.get("category") not in value:
                return False
        elif key == "category":
            if story.get("category") != value:
                return False
        elif key == "tags_any":
            if not any(t in tags for t in value):
                return False
        elif key == "tags_all":
            if not all(t in tags for t in value):
                return False
        elif key == "has_video":
            if has_video != value:
                return False
        elif key == "has_photos":
            if has_photos != value:
                return False
    return True


# ─────────────────────────────────────────────────────────
# API 端点
# ─────────────────────────────────────────────────────────

@router.post("/timeline", response_model=TimelineResponse)
async def get_timeline_stories(
    filter: StoryFilter,
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo)
):
    """
    获取时间线故事（用于展示功能）

    支持多维筛选：
    - 时间段筛选（预设或自定义）
    - 分类筛选
    - 标签筛选
    - 媒体类型筛选
    """
    # 构建筛选条件
    query_filters: List[tuple] = []

    # 时间范围筛选
    if filter.time_range:
        start_date, end_date = None, None
        if filter.time_range.preset and filter.time_range.preset != "custom":
            start_date, end_date = calculate_preset_dates(filter.time_range.preset)
        else:
            start_date = filter.time_range.start_date
            end_date = filter.time_range.end_date

        if start_date:
            query_filters.append(("happened_at_gte", start_date.isoformat()))
        if end_date:
            query_filters.append(("happened_at_lte", end_date.isoformat()))

    # 分类筛选
    if filter.categories:
        query_filters.append(("categories", filter.categories))

    # 标签筛选
    if filter.tags:
        query_filters.append(("tags_any", filter.tags))

    # 媒体类型筛选
    if filter.has_video is not None:
        query_filters.append(("has_video", filter.has_video))
    if filter.has_photos is not None:
        query_filters.append(("has_photos", filter.has_photos))

    # 取全部故事 → 内存筛选 → 按发生时间倒序
    all_stories = await _load_all_stories(story_repo, current_user["id"])
    matched = [s for s in all_stories if _match_filters(s, query_filters)]
    matched.sort(key=lambda s: s.get("happened_at") or "", reverse=True)
    total = len(matched)
    stories = matched[filter.offset: filter.offset + filter.limit]

    # 转换为展示格式
    showcase_stories = []
    categories_summary: Dict[str, int] = {}

    for story in stories:
        # 读取时兜底：缺少缩略图的媒体按需补生成一张
        await _ensure_thumbnails(story)

        duration = estimate_story_duration(story)

        category = story.get("category")
        if category:
            categories_summary[category] = categories_summary.get(category, 0) + 1

        showcase_stories.append(StoryForShowcase(
            id=story["id"],
            title=story.get("title"),
            description=story.get("description"),
            category=category,
            tags=story.get("tags") or [],
            happened_at=_parse_dt(story.get("happened_at")) or datetime.utcnow(),
            media_files=story.get("media_files") or [],
            rich_content=story.get("rich_content"),
            duration_estimate=duration
        ))

    # 确定时间范围（基于全部筛选结果，而不是当前页）
    matched_dates = [d for d in (_parse_dt(s.get("happened_at")) for s in matched) if d]
    if matched_dates:
        time_range_start = min(matched_dates)
        time_range_end = max(matched_dates)
    else:
        time_range_start = datetime.utcnow()
        time_range_end = datetime.utcnow()

    return TimelineResponse(
        stories=showcase_stories,
        total=total,
        time_range_start=time_range_start,
        time_range_end=time_range_end,
        categories_summary=categories_summary
    )


@router.get("/categories/summary")
async def get_categories_summary(
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo)
):
    """获取分类统计摘要"""
    categories = ["生活", "工作", "学习", "运动", "杂项"]
    summary = {c: 0 for c in categories}

    for story in await _load_all_stories(story_repo, current_user["id"]):
        category = story.get("category")
        if category:
            summary[category] = summary.get(category, 0) + 1

    return {"categories": summary}


@router.get("/tags/popular")
async def get_popular_tags(
    limit: int = Query(10, ge=1, le=50),
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo)
):
    """获取热门标签"""
    counter: Dict[str, int] = {}
    for story in await _load_all_stories(story_repo, current_user["id"]):
        for tag in story.get("tags") or []:
            counter[tag] = counter.get(tag, 0) + 1

    tags = sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))[:limit]
    return {"tags": [{"name": name, "count": count} for name, count in tags]}


@router.post("/bgm/upload")
async def upload_bgm(
    bgm_file: UploadFile = File(...),
    name: str = Form(...),
    current_user: Dict = Depends(get_current_user)
):
    """
    上传背景音乐文件
    
    支持格式：mp3, wav, m4a, ogg
    大小限制：50MB
    """
    # TODO: 实现BGM上传逻辑
    raise HTTPException(status_code=501, detail="功能待实现")


@router.get("/bgm/list")
async def list_bgm_files(
    current_user: Dict = Depends(get_current_user)
):
    """获取用户的背景音乐列表"""
    # TODO: 实现BGM列表获取
    return {"bgm_files": []}