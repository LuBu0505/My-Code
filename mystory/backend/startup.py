#!/usr/bin/env python3
"""
Azure App Service 启动入口

使用 gunicorn + uvicorn worker 启动 FastAPI 应用。
Azure Python App Service 默认会查找此文件作为启动命令。
"""

import os

# 确保 CWD 正确（Azure 可能从 /home/site/wwwroot 启动）
# 项目结构：wwwroot/backend/app/main.py
_this_dir = os.path.dirname(os.path.abspath(__file__))
if os.path.basename(_this_dir) == "backend":
    os.chdir(_this_dir)

# 设置端口（Azure 通过 PORT 环境变量注入，默认 8000）
port = int(os.environ.get("PORT", 8000))
workers = int(os.environ.get("WEB_CONCURRENCY", 1))

# gunicorn 命令行参数
bind = f"0.0.0.0:{port}"
worker_class = "uvicorn.workers.UvicornWorker"
wsgi_app = "app.main:app"
