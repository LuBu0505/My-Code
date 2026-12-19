from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import os

from app.core.config import settings
from app.storage import init_storage
from app.api import auth_router, stories_router, invite_router, showcase_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    print("=" * 50)
    print("MyStory 服务启动中...")
    print(f"  版本: 1.0.0")
    print(f"  环境: {'开发' if settings.DEBUG else '生产'}")
    print(f"  地址: {settings.APP_HOST}:{settings.APP_PORT}")

    # 初始化存储（根据 STORAGE_BACKEND 自动选择）
    await init_storage()
    print("=" * 50)

    yield

    print("MyStory 服务已停止")


def create_app() -> FastAPI:
    app = FastAPI(
        title="MyStory API",
        description=f"记录美好瞬间的 API 服务（存储后端: {settings.STORAGE_BACKEND}）",
        version="1.0.0",
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # 静态文件服务（上传的图片/视频）
    uploads_dir = settings.resolved_upload_dir
    os.makedirs(uploads_dir, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

    # 路由
    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(stories_router, prefix="/api/v1")
    app.include_router(invite_router, prefix="/api/v1")
    app.include_router(showcase_router, prefix="/api/v1")

    @app.get("/")
    async def root():
        return {
            "message": "MyStory API 正在运行",
            "storage_backend": settings.STORAGE_BACKEND,
            "docs": "/docs" if settings.DEBUG else "disabled",
        }

    @app.get("/health")
    async def health_check():
        return {"status": "healthy", "storage_backend": settings.STORAGE_BACKEND}

    return app


app = create_app()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.APP_HOST,
        port=settings.APP_PORT,
        reload=settings.DEBUG,
        log_level="info" if settings.DEBUG else "warning",
    )
