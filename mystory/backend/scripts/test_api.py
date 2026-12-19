#!/usr/bin/env python3
"""
API 测试脚本
"""

import asyncio
import aiohttp
import json
import sys
import os

# 添加项目根目录到 Python 路径
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from app.core.config import settings


async def test_api():
    """测试 API 接口"""
    base_url = f"http://{settings.APP_HOST}:{settings.APP_PORT}/api/v1"
    
    print("🧪 开始测试 API 接口...")
    print(f"📡 测试地址: {base_url}")
    
    async with aiohttp.ClientSession() as session:
        # 1. 测试根路径
        print("\n1. 测试根路径...")
        try:
            async with session.get(f"http://{settings.APP_HOST}:{settings.APP_PORT}/") as resp:
                print(f"   ✅ 状态码: {resp.status}")
                data = await resp.json()
                print(f"   📝 响应: {data}")
        except Exception as e:
            print(f"   ❌ 失败: {e}")
        
        # 2. 测试健康检查
        print("\n2. 测试健康检查...")
        try:
            async with session.get(f"http://{settings.APP_HOST}:{settings.APP_PORT}/health") as resp:
                print(f"   ✅ 状态码: {resp.status}")
                data = await resp.json()
                print(f"   📝 响应: {data}")
        except Exception as e:
            print(f"   ❌ 失败: {e}")
        
        # 3. 测试微信登录（开发测试）
        print("\n3. 测试微信登录...")
        try:
            test_data = {
                "code": "test_code_12345",
                "nickname": "测试用户",
                "avatar_url": "https://via.placeholder.com/150"
            }
            
            async with session.post(f"{base_url}/auth/wx-login", json=test_data) as resp:
                print(f"   ✅ 状态码: {resp.status}")
                if resp.status == 200:
                    data = await resp.json()
                    print(f"   📝 登录成功!")
                    print(f"   🔐 Token: {data['access_token'][:20]}...")
                    print(f"   👤 用户: {data['user']['nickname']}")
                    return data['access_token']
                else:
                    data = await resp.json()
                    print(f"   ❌ 登录失败: {data}")
        except Exception as e:
            print(f"   ❌ 失败: {e}")
    
    return None


async def test_with_token(token):
    """使用 token 测试受保护接口"""
    base_url = f"http://{settings.APP_HOST}:{settings.APP_PORT}/api/v1"
    
    print("\n🔐 测试受保护接口...")
    
    headers = {"Authorization": f"Bearer {token}"}
    
    async with aiohttp.ClientSession(headers=headers) as session:
        # 1. 测试获取用户信息
        print("\n1. 测试获取用户信息...")
        try:
            async with session.get(f"{base_url}/auth/me") as resp:
                print(f"   ✅ 状态码: {resp.status}")
                if resp.status == 200:
                    data = await resp.json()
                    print(f"   📝 用户信息: {data['nickname']}")
                else:
                    data = await resp.json()
                    print(f"   ❌ 失败: {data}")
        except Exception as e:
            print(f"   ❌ 失败: {e}")
        
        # 2. 测试创建故事
        print("\n2. 测试创建故事...")
        try:
            story_data = {
                "title": "测试故事",
                "description": "这是一个测试故事",
                "happened_at": "2026-03-22T10:00:00"
            }
            
            async with session.post(f"{base_url}/stories/", json=story_data) as resp:
                print(f"   ✅ 状态码: {resp.status}")
                if resp.status == 200:
                    data = await resp.json()
                    print(f"   📝 故事创建成功!")
                    print(f"   🆔 故事ID: {data['id']}")
                    return data['id']
                else:
                    data = await resp.json()
                    print(f"   ❌ 失败: {data}")
        except Exception as e:
            print(f"   ❌ 失败: {e}")
    
    return None


async def main():
    """主函数"""
    print("=" * 50)
    print("MyStory API 测试工具")
    print("=" * 50)
    
    # 检查服务是否运行
    try:
        token = await test_api()
        if token:
            await test_with_token(token)
    except Exception as e:
        print(f"\n❌ 测试过程中发生错误: {e}")
        print("💡 提示: 请确保后端服务正在运行")
    
    print("\n" + "=" * 50)
    print("✅ API 测试完成")
    print("=" * 50)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n👋 测试已取消")
        sys.exit(0)
