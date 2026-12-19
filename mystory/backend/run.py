#!/usr/bin/env python3
"""
MyStory 后端启动脚本

启动时会询问使用哪种存储后端（可通过 --backend 参数跳过交互）：
  python run.py              → 交互式询问
  python run.py --backend json        → 直接使用 JSON 文件存储
  python run.py --backend postgresql  → 直接使用 PostgreSQL
"""

import os
import sys
import argparse


def _print_banner():
    print()
    print("╔══════════════════════════════════════════════╗")
    print("║          MyStory 后端服务  v1.0.0            ║")
    print("║          记录美好瞬间的后端 API              ║")
    print("╚══════════════════════════════════════════════╝")
    print()


def _choose_backend(cli_backend: str | None) -> str:
    """
    确定存储后端：
      1. CLI 参数优先（--backend json / --backend postgresql）
      2. 环境变量 STORAGE_BACKEND
      3. 交互式选择
    """
    # 1. CLI 参数
    if cli_backend:
        backend = cli_backend.lower()
        if backend not in ("json", "postgresql"):
            print(f"❌ 无效的 --backend 值: {cli_backend}（只支持 json / postgresql）")
            sys.exit(1)
        return backend

    # 2. 环境变量
    env_backend = os.environ.get("STORAGE_BACKEND", "").lower()
    if env_backend in ("json", "postgresql"):
        return env_backend

    # 3. 交互式选择
    print("请选择存储后端：")
    print()
    print("  [1] JSON 文件  ── 零配置，本地 JSON 文件存储，适合开发/个人使用")
    print("  [2] PostgreSQL ── 生产级关系数据库，适合多用户 / 生产部署")
    print()

    while True:
        choice = input("请输入选项 [1/2]（直接回车默认选 1）: ").strip()
        if choice in ("", "1"):
            return "json"
        if choice == "2":
            return "postgresql"
        print("  ⚠️  请输入 1 或 2")


def _write_env_backend(backend: str):
    """将选择写入 .env 文件（如果存在则更新，否则追加）"""
    env_file = os.path.join(os.path.dirname(__file__), ".env")

    if os.path.exists(env_file):
        with open(env_file, "r", encoding="utf-8") as f:
            lines = f.readlines()

        found = False
        new_lines = []
        for line in lines:
            if line.strip().startswith("STORAGE_BACKEND"):
                new_lines.append(f"STORAGE_BACKEND={backend}\n")
                found = True
            else:
                new_lines.append(line)

        if not found:
            new_lines.append(f"\nSTORAGE_BACKEND={backend}\n")

        with open(env_file, "w", encoding="utf-8") as f:
            f.writelines(new_lines)
    else:
        # 从 .env.example 复制并修改
        example_file = os.path.join(os.path.dirname(__file__), ".env.example")
        if os.path.exists(example_file):
            with open(example_file, "r", encoding="utf-8") as f:
                content = f.read()
            content = content.replace(
                "STORAGE_BACKEND=json", f"STORAGE_BACKEND={backend}"
            )
            # 确保有这行
            if "STORAGE_BACKEND" not in content:
                content = f"STORAGE_BACKEND={backend}\n" + content
            with open(env_file, "w", encoding="utf-8") as f:
                f.write(content)
            print(f"  ✓ 已从 .env.example 创建 .env")
        else:
            with open(env_file, "w", encoding="utf-8") as f:
                f.write(f"STORAGE_BACKEND={backend}\n")

    print(f"  ✓ 已将 STORAGE_BACKEND={backend} 写入 .env")


def _check_pg_config(settings):
    """检查 PostgreSQL 所需的配置"""
    issues = []
    if "password" in settings.DATABASE_URL and "yourpassword" not in settings.DATABASE_URL:
        pass  # 可能已配置
    if settings.DATABASE_URL == "postgresql+asyncpg://postgres:password@localhost:5432/mystory":
        issues.append("DATABASE_URL 仍为默认值，请在 .env 中配置真实的数据库连接")
    return issues


def main():
    parser = argparse.ArgumentParser(description="MyStory 后端启动脚本")
    parser.add_argument(
        "--backend",
        choices=["json", "postgresql"],
        default=None,
        help="存储后端 (json | postgresql)，跳过交互式选择",
    )
    parser.add_argument("--host", default=None, help="监听地址（覆盖 .env APP_HOST）")
    parser.add_argument("--port", type=int, default=None, help="监听端口（覆盖 .env APP_PORT）")
    parser.add_argument("--no-reload", action="store_true", help="禁用热重载")
    args = parser.parse_args()

    _print_banner()

    # ── 1. 选择存储后端 ──────────────────────────────────
    backend = _choose_backend(args.backend)
    print()
    print(f"  ✓ 使用存储后端: {'JSON 文件' if backend == 'json' else 'PostgreSQL'}")

    # 将选择持久化到 .env
    _write_env_backend(backend)

    # 设置环境变量（让本进程及 reload 子进程都能读到）
    os.environ["STORAGE_BACKEND"] = backend

    # ── 2. 加载配置（必须在写入 .env 之后）─────────────────
    # 重新导入以读取刚写入的 STORAGE_BACKEND
    if "app.core.config" in sys.modules:
        del sys.modules["app.core.config"]
    if "app" in sys.modules:
        # 清理所有 app.* 模块缓存，确保使用新配置
        to_delete = [k for k in sys.modules if k.startswith("app.")]
        for k in to_delete:
            del sys.modules[k]

    from app.core.config import settings

    # ── 3. 显示配置信息 ────────────────────────────────────
    print()
    if backend == "json":
        json_dir = os.path.abspath(settings.JSON_DATA_DIR)
        print(f"  📁 JSON 数据目录: {json_dir}")
        print(f"     └─ users.json     （用户信息）")
        print(f"     └─ stories.json   （故事 + 媒体关联）")
        print(f"     └─ _meta.json     （自增 ID 计数器）")
    else:
        issues = _check_pg_config(settings)
        db_display = settings.DATABASE_URL.split("@")[-1] if "@" in settings.DATABASE_URL else settings.DATABASE_URL
        print(f"  🐘 PostgreSQL: {db_display}")
        if issues:
            for issue in issues:
                print(f"  ⚠️  {issue}")

    upload_dir = os.path.abspath(settings.UPLOAD_DIR)
    print(f"  📂 文件上传目录: {upload_dir}")

    if settings.SECRET_KEY == "change-me-in-production":
        print("  ⚠️  警告: 请在生产环境中修改 SECRET_KEY")
    if not settings.WX_APP_ID:
        print("  ℹ️  微信 AppID 未配置，将使用开发测试模式（test_code_* 登录）")

    host = args.host or settings.APP_HOST
    port = args.port or settings.APP_PORT
    reload = (not args.no_reload) and settings.DEBUG

    print()
    print(f"  🚀 启动地址: http://{host}:{port}")
    if settings.DEBUG:
        print(f"  📚 API 文档:  http://{host}:{port}/docs")
    print()
    print("=" * 50)

    # ── 4. 启动 uvicorn ────────────────────────────────────
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=host,
        port=port,
        reload=reload,
        log_level="info" if settings.DEBUG else "warning",
        access_log=True,
    )


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n👋 服务已停止")
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ 启动失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
