#!/usr/bin/env python3
"""
数据库初始化脚本
"""

import asyncio
import sys
import os

# 添加项目根目录到 Python 路径
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from app.database import create_tables
from app.core.config import settings


async def main():
    """初始化数据库"""
    print("🔄 正在初始化数据库...")
    
    try:
        # 创建表
        await create_tables()
        print("✅ 数据库表创建成功")
        
        # 检查上传目录
        upload_dir = settings.resolved_upload_dir
        if not os.path.exists(upload_dir):
            os.makedirs(upload_dir)
            print(f"✅ 创建上传目录: {upload_dir}")
        
        print("🎉 数据库初始化完成")
        
    except Exception as e:
        print(f"❌ 初始化失败: {e}")
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
