"""
PostgreSQL 存储实现（基于 SQLAlchemy async）

将原来散落在 api/auth.py 和 api/stories.py 里的 ORM 操作
统一封装为 Repository，与 JSON 实现保持相同接口。
"""

from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import func, desc, asc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.storage.base import UserRepository, StoryRepository
from app.models.user import User
from app.models.story import Story, MediaFile, MediaType


def _user_to_dict(u: User) -> Dict:
    return {
        "id": u.id,
        "openid": u.openid,
        "unionid": u.unionid,
        "nickname": u.nickname,
        "avatar_url": u.avatar_url,
        "is_active": u.is_active,
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "updated_at": u.updated_at.isoformat() if u.updated_at else None,
    }


def _media_to_dict(m: MediaFile) -> Dict:
    return {
        "id": m.id,
        "story_id": m.story_id,
        "file_type": m.file_type.value if hasattr(m.file_type, "value") else m.file_type,
        "original_name": m.original_name,
        "file_path": m.file_path,
        "file_url": m.file_url,
        "thumbnail_url": m.thumbnail_url,
        "file_size": m.file_size,
        "width": m.width,
        "height": m.height,
        "duration": m.duration,
        "sort_order": m.sort_order,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


def _story_to_dict(s: Story) -> Dict:
    d = {
        "id": s.id,
        "user_id": s.user_id,
        "title": s.title,
        "description": s.description,
        "happened_at": s.happened_at.isoformat() if s.happened_at else None,
        "latitude": s.latitude,
        "longitude": s.longitude,
        "location_name": s.location_name,
        "address": s.address,
        "tags": s.tags or [],
        "category": getattr(s, "category", None),
        "rich_content": getattr(s, "rich_content", None),
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "updated_at": s.updated_at.isoformat() if s.updated_at else None,
        "media_files": [],
        "author_nickname": None,
        "author_avatar": None,
    }
    # 如果已经预加载了关联对象
    if hasattr(s, "media_files") and s.media_files is not None:
        try:
            d["media_files"] = [_media_to_dict(m) for m in s.media_files]
        except Exception:
            pass
    if hasattr(s, "author") and s.author is not None:
        try:
            d["author_nickname"] = s.author.nickname
            d["author_avatar"] = s.author.avatar_url
        except Exception:
            pass
    return d


# ─────────────────────────────────────────────────────────
# PostgreSQL 用户仓库
# ─────────────────────────────────────────────────────────
class PgUserRepository(UserRepository):
    def __init__(self, db: AsyncSession):
        self._db = db

    async def get_by_id(self, user_id: int) -> Optional[Dict]:
        result = await self._db.execute(select(User).where(User.id == user_id))
        u = result.scalar_one_or_none()
        return _user_to_dict(u) if u else None

    async def get_by_openid(self, openid: str) -> Optional[Dict]:
        result = await self._db.execute(select(User).where(User.openid == openid))
        u = result.scalar_one_or_none()
        return _user_to_dict(u) if u else None

    async def create(
        self,
        openid: str,
        unionid: Optional[str] = None,
        nickname: Optional[str] = None,
        avatar_url: Optional[str] = None,
    ) -> Dict:
        u = User(openid=openid, unionid=unionid, nickname=nickname, avatar_url=avatar_url)
        self._db.add(u)
        await self._db.flush()
        await self._db.refresh(u)
        return _user_to_dict(u)

    async def update(self, user_id: int, **fields) -> Optional[Dict]:
        result = await self._db.execute(select(User).where(User.id == user_id))
        u = result.scalar_one_or_none()
        if not u:
            return None
        for k, v in fields.items():
            if v is not None:
                setattr(u, k, v)
        u.updated_at = datetime.utcnow()
        await self._db.flush()
        await self._db.refresh(u)
        return _user_to_dict(u)


# ─────────────────────────────────────────────────────────
# PostgreSQL 故事仓库
# ─────────────────────────────────────────────────────────
class PgStoryRepository(StoryRepository):
    def __init__(self, db: AsyncSession):
        self._db = db

    async def create(self, user_id: int, data: Dict[str, Any]) -> Dict:
        happened_at_raw = data.get("happened_at")
        if isinstance(happened_at_raw, str):
            try:
                happened_at = datetime.fromisoformat(happened_at_raw)
            except ValueError:
                happened_at = datetime.utcnow()
        elif isinstance(happened_at_raw, datetime):
            happened_at = happened_at_raw
        else:
            happened_at = datetime.utcnow()

        story = Story(
            user_id=user_id,
            title=data.get("title"),
            description=data.get("description"),
            happened_at=happened_at,
            latitude=data.get("latitude"),
            longitude=data.get("longitude"),
            location_name=data.get("location_name"),
            address=data.get("address"),
            tags=data.get("tags", []),
        )
        self._db.add(story)
        await self._db.flush()
        await self._db.refresh(story, ["author"])
        return _story_to_dict(story)

    async def get_by_id(self, story_id: int, user_id: int) -> Optional[Dict]:
        q = (
            select(Story)
            .where(Story.id == story_id, Story.user_id == user_id)
            .options(selectinload(Story.media_files), selectinload(Story.author))
        )
        result = await self._db.execute(q)
        s = result.scalar_one_or_none()
        return _story_to_dict(s) if s else None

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
        q = select(Story).where(Story.user_id == user_id)

        if year:
            q = q.where(func.extract("year", Story.happened_at) == year)
        if month:
            q = q.where(func.extract("month", Story.happened_at) == month)
        if category:
            q = q.where(Story.category == category)

        order_col = Story.happened_at if sort_by == "happened_at" else Story.created_at
        q = q.order_by(desc(order_col) if sort_order == "desc" else asc(order_col))

        count_q = select(func.count()).select_from(q.subquery())
        total = (await self._db.execute(count_q)).scalar_one()

        q = (
            q.offset((page - 1) * page_size)
            .limit(page_size)
            .options(selectinload(Story.media_files), selectinload(Story.author))
        )
        stories = (await self._db.execute(q)).scalars().all()

        return {"total": total, "items": [_story_to_dict(s) for s in stories]}

    async def update(self, story_id: int, user_id: int, data: Dict[str, Any]) -> Optional[Dict]:
        result = await self._db.execute(
            select(Story).where(Story.id == story_id, Story.user_id == user_id)
        )
        story = result.scalar_one_or_none()
        if not story:
            return None
        for k, v in data.items():
            if v is not None and k not in ("id", "user_id", "created_at"):
                setattr(story, k, v)
        story.updated_at = datetime.utcnow()
        await self._db.flush()
        await self._db.refresh(story, ["media_files", "author"])
        return _story_to_dict(story)

    async def delete(self, story_id: int, user_id: int) -> bool:
        q = (
            select(Story)
            .where(Story.id == story_id, Story.user_id == user_id)
            .options(selectinload(Story.media_files))
        )
        result = await self._db.execute(q)
        story = result.scalar_one_or_none()
        if not story:
            return False
        # 物理文件由 API 层在调用 delete 前负责删除（已有逻辑）
        await self._db.delete(story)
        await self._db.flush()
        return True

    async def add_media(
        self, story_id: Optional[int], user_id: int, media_data: Dict[str, Any]
    ) -> Dict:
        file_type_raw = media_data.get("file_type", "photo")
        if isinstance(file_type_raw, str):
            file_type = MediaType.video if file_type_raw == "video" else MediaType.photo
        else:
            file_type = file_type_raw

        media = MediaFile(
            story_id=story_id,
            file_type=file_type,
            original_name=media_data.get("original_name"),
            file_path=media_data.get("file_path"),
            file_url=media_data.get("file_url"),
            thumbnail_url=media_data.get("thumbnail_url"),
            file_size=media_data.get("file_size"),
            width=media_data.get("width"),
            height=media_data.get("height"),
            duration=media_data.get("duration"),
            sort_order=media_data.get("sort_order", 0),
        )
        self._db.add(media)
        await self._db.flush()
        await self._db.refresh(media)
        return _media_to_dict(media)

    async def get_stats(self, user_id: int) -> Dict[str, Any]:
        # 故事总数
        total_stories = (
            await self._db.execute(
                select(func.count()).where(Story.user_id == user_id)
            )
        ).scalar_one()

        # 媒体统计
        media_q = (
            select(MediaFile.file_type, func.count())
            .join(Story, Story.id == MediaFile.story_id)
            .where(Story.user_id == user_id)
            .group_by(MediaFile.file_type)
        )
        media_rows = (await self._db.execute(media_q)).all()
        total_photos = sum(c for ft, c in media_rows if ft == MediaType.photo)
        total_videos = sum(c for ft, c in media_rows if ft == MediaType.video)

        # 地点统计
        total_locations = (
            await self._db.execute(
                select(func.count(func.distinct(Story.location_name))).where(
                    Story.user_id == user_id, Story.location_name.isnot(None)
                )
            )
        ).scalar_one() or 0

        # 月度统计
        month_q = (
            select(
                func.extract("year", Story.happened_at).label("year"),
                func.extract("month", Story.happened_at).label("month"),
                func.count().label("count"),
            )
            .where(Story.user_id == user_id)
            .group_by("year", "month")
            .order_by(desc("year"), desc("month"))
        )
        month_stats = [
            {"year": int(r.year), "month": int(r.month), "count": r.count}
            for r in (await self._db.execute(month_q)).all()
        ]

        return {
            "total_stories": total_stories,
            "total_photos": total_photos,
            "total_videos": total_videos,
            "total_locations": total_locations,
            "month_stats": month_stats,
        }
