"""
存储层工厂 & FastAPI 依赖注入

根据 settings.STORAGE_BACKEND 自动选择 JSON 或 PostgreSQL 实现。
API 路由只需 Depends(get_user_repo) / Depends(get_story_repo)，
无需感知底层差异。
"""

from typing import AsyncGenerator
from fastapi import Depends
from app.core.config import settings
from app.storage.base import UserRepository, StoryRepository


# ─────────────────────────────────────────────────────────
# JSON 后端：单例仓库（无状态，不需要连接池）
# ─────────────────────────────────────────────────────────
_json_user_repo: "JsonUserRepository | None" = None
_json_story_repo: "JsonStoryRepository | None" = None


def _get_json_user_repo() -> "JsonUserRepository":
    global _json_user_repo
    if _json_user_repo is None:
        from app.storage.json_storage import JsonUserRepository
        _json_user_repo = JsonUserRepository()
    return _json_user_repo


def _get_json_story_repo() -> "JsonStoryRepository":
    global _json_story_repo
    if _json_story_repo is None:
        from app.storage.json_storage import JsonStoryRepository
        _json_story_repo = JsonStoryRepository()
    return _json_story_repo


# ─────────────────────────────────────────────────────────
# PostgreSQL 后端：每次请求创建一个 session 包装的仓库
# ─────────────────────────────────────────────────────────
async def _pg_user_repo_dep():
    """PostgreSQL 用户仓库依赖（每次请求一个 session）"""
    from app.database import AsyncSessionLocal
    from app.storage.pg_storage import PgUserRepository
    async with AsyncSessionLocal() as session:
        try:
            repo = PgUserRepository(session)
            yield repo
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def _pg_story_repo_dep():
    """PostgreSQL 故事仓库依赖（每次请求一个 session）"""
    from app.database import AsyncSessionLocal
    from app.storage.pg_storage import PgStoryRepository
    async with AsyncSessionLocal() as session:
        try:
            repo = PgStoryRepository(session)
            yield repo
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


# ─────────────────────────────────────────────────────────
# 统一对外依赖函数（路由中使用这两个）
# ─────────────────────────────────────────────────────────
async def get_user_repo() -> AsyncGenerator[UserRepository, None]:
    if settings.is_json_backend:
        yield _get_json_user_repo()
    else:
        async for repo in _pg_user_repo_dep():
            yield repo


async def get_story_repo() -> AsyncGenerator[StoryRepository, None]:
    if settings.is_json_backend:
        yield _get_json_story_repo()
    else:
        async for repo in _pg_story_repo_dep():
            yield repo


# ─────────────────────────────────────────────────────────
# 初始化（应用启动时调用）
# ─────────────────────────────────────────────────────────
async def init_storage():
    """根据存储后端执行初始化"""
    import os
    os.makedirs(settings.resolved_upload_dir, exist_ok=True)

    if settings.is_json_backend:
        os.makedirs(settings.resolved_json_data_dir, exist_ok=True)
        print(f"  存储后端: JSON 文件  →  {settings.resolved_json_data_dir}")
    else:
        from app.database import create_tables
        await create_tables()
        print(f"  存储后端: PostgreSQL  →  {settings.DATABASE_URL.split('@')[-1]}")
