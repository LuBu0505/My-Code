"""
数据库层（仅在 STORAGE_BACKEND=postgresql 时被加载）

JSON 模式下此文件不会被 import，不需要安装 asyncpg。
"""

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings


class Base(DeclarativeBase):
    pass


# 延迟创建 engine，只在 PG 后端时才真正建立连接
def _build_engine():
    return create_async_engine(
        settings.DATABASE_URL,
        echo=settings.DEBUG,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
    )


# 模块级变量，仅 PG 模式下初始化
engine = None
AsyncSessionLocal = None

if settings.is_pg_backend:
    engine = _build_engine()
    AsyncSessionLocal = async_sessionmaker(
        engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autocommit=False,
        autoflush=False,
    )


async def get_db():
    """原始 session 依赖（保留向后兼容，新代码请用 storage 层）"""
    if AsyncSessionLocal is None:
        raise RuntimeError("当前存储后端为 JSON，不支持直接调用 get_db()")
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_tables():
    """初始化建表（仅 PG 模式）"""
    if engine is None:
        return
    # 确保所有模型都被导入
    from app.models import User, Story, MediaFile  # noqa: F401
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
