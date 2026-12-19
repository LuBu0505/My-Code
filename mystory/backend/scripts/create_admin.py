#!/usr/bin/env python3
"""
创建管理员用户脚本
"""

import asyncio
import sys
import os

# 添加项目根目录到 Python 路径
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from app.database import get_db
from app.models.user import User
from sqlalchemy import select


async def create_admin_user():
    """创建管理员用户"""
    print("🔄 正在创建管理员用户...")
    
    async for db in get_db():
        try:
            # 检查是否已存在
            result = await db.execute(select(User).where(User.openid == "admin"))
            existing_user = result.scalar_one_or_none()
            
            if existing_user:
                print("✅ 管理员用户已存在")
                return
            
            # 创建管理员用户
            admin_user = User(
                openid="admin",
                unionid=None,
                nickname="管理员",
                avatar_url="https://via.placeholder.com/150",
                is_active=True
            )
            
            db.add(admin_user)
            await db.flush()
            await db.refresh(admin_user)
            
            print("✅ 管理员用户创建成功")
            print(f"   ID: {admin_user.id}")
            print(f"   昵称: {admin_user.nickname}")
            print(f"   OpenID: {admin_user.openid}")
            
        except Exception as e:
            print(f"❌ 创建失败: {e}")
            raise


async def main():
    """主函数"""
    try:
        await create_admin_user()
    except Exception as e:
        print(f"❌ 脚本执行失败: {e}")
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
