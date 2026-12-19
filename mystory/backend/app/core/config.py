from pydantic_settings import BaseSettings
from typing import List, Literal
from pathlib import Path

# ── 项目根目录：backend/（本文件在 app/core/ 下，向上两级）──────────
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    # ============================================================
    # 存储后端选择：json（本地JSON文件） 或 postgresql
    # 可在 .env 中设置，也可由 run.py 启动时交互式写入
    # ============================================================
    STORAGE_BACKEND: Literal["json", "postgresql"] = "json"

    # 数据库（仅 STORAGE_BACKEND=postgresql 时生效）
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/mystory"

    # JSON 存储目录（仅 STORAGE_BACKEND=json 时生效）
    # 支持相对路径（基于 backend/ 目录）或绝对路径
    JSON_DATA_DIR: str = "./data"

    # JWT
    SECRET_KEY: str = "change-me-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7天

    # 微信
    WX_APP_ID: str = ""
    WX_APP_SECRET: str = ""

    # 文件上传（图片/视频实体文件存放目录，两种存储后端均使用）
    # 支持相对路径（基于 backend/ 目录）或绝对路径
    UPLOAD_DIR: str = "./uploads"
    MAX_FILE_SIZE_MB: int = 100

    # 服务
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    DEBUG: bool = True

    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:3000"

    @property
    def allowed_origins_list(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",")]

    @property
    def is_json_backend(self) -> bool:
        return self.STORAGE_BACKEND == "json"

    @property
    def is_pg_backend(self) -> bool:
        return self.STORAGE_BACKEND == "postgresql"

    # ── 解析后的绝对路径（自动将相对路径基于 BACKEND_DIR 解析）──────
    @property
    def resolved_json_data_dir(self) -> str:
        p = Path(self.JSON_DATA_DIR)
        return str(p.resolve() if not p.is_absolute() else p)

    @property
    def resolved_upload_dir(self) -> str:
        p = Path(self.UPLOAD_DIR)
        return str(p.resolve() if not p.is_absolute() else p)

    class Config:
        env_file = str(BACKEND_DIR / ".env")
        case_sensitive = True


settings = Settings()
