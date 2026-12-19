"""
认证路由

完全基于 Repository 接口，不引用任何 SQLAlchemy / JSON 细节。
"""

from fastapi import APIRouter, Depends, HTTPException, status
from typing import Dict, Any, Optional
import httpx

from app.storage import get_user_repo
from app.storage.base import UserRepository
from app.schemas.user import WxLoginRequest, TokenResponse, UserResponse, UserUpdate
from app.core.security import create_access_token, get_current_user
from app.core.config import settings

# 邀请码工具函数（复用 invite.py 中的文件操作）
from app.api.invite import _read_codes, _write_codes, _lock as _invite_lock

router = APIRouter(prefix="/auth", tags=["认证"])


async def _consume_invite_code(code: str, new_user_id: int) -> bool:
    """
    核销邀请码：
    - 邀请码存在且未使用 → 标记为已使用并返回 True
    - 否则返回 False
    """
    async with _invite_lock:
        codes = _read_codes()
        for c in codes:
            if c["code"].upper() == code.upper() and c["used_by"] is None:
                from datetime import datetime
                c["used_by"] = new_user_id
                c["used_at"] = datetime.utcnow().isoformat()
                _write_codes(codes)
                return True
    return False


async def _is_invite_code_valid(code: str) -> bool:
    """检查邀请码是否存在且未使用（不消耗）"""
    async with _invite_lock:
        codes = _read_codes()
    return any(c["code"].upper() == code.upper() and c["used_by"] is None for c in codes)


@router.post("/wx-login", response_model=TokenResponse, summary="微信小程序登录")
async def wx_login(
    data: WxLoginRequest,
    user_repo: UserRepository = Depends(get_user_repo),
):
    """
    微信小程序登录：
    1. 小程序端调用 wx.login() 获取 code
    2. 服务端用 code 换取 openid（若 AppID/Secret 未配置，支持 test_code_* 绕过）
    3. 新用户必须提供有效邀请码；老用户直接放行
    4. 查找或创建用户，返回 JWT token
    """
    openid: Optional[str] = None
    unionid: Optional[str] = None

    # ── 开发测试模式：code 以 test_code_ 开头时跳过微信鉴权 ──
    if data.code.startswith("test_code_") or not settings.WX_APP_ID:
        openid = f"dev_{data.code}"
        unionid = None
    else:
        wx_url = "https://api.weixin.qq.com/sns/jscode2session"
        params = {
            "appid": settings.WX_APP_ID,
            "secret": settings.WX_APP_SECRET,
            "js_code": data.code,
            "grant_type": "authorization_code",
        }
        async with httpx.AsyncClient() as client:
            resp = await client.get(wx_url, params=params, timeout=10)
            wx_data = resp.json()

        if "errcode" in wx_data and wx_data["errcode"] != 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"微信登录失败: {wx_data.get('errmsg', '未知错误')}",
            )

        openid = wx_data.get("openid")
        unionid = wx_data.get("unionid")

    if not openid:
        raise HTTPException(status_code=400, detail="无法获取 openid")

    # 查找用户
    user = await user_repo.get_by_openid(openid)

    if user is None:
        # ── 新用户：必须提供有效邀请码（测试模式跳过） ──
        is_test = data.code.startswith("test_code_") or not settings.WX_APP_ID
        if not is_test:
            if not data.invite_code:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="新用户注册需要邀请码",
                )
            if not await _is_invite_code_valid(data.invite_code):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="邀请码无效或已被使用",
                )

        # 创建用户
        user = await user_repo.create(
            openid=openid,
            unionid=unionid,
            nickname=data.nickname,
            avatar_url=data.avatar_url,
        )

        # 核销邀请码
        if not is_test and data.invite_code:
            await _consume_invite_code(data.invite_code, user["id"])

    else:
        # 更新昵称 / 头像
        updates: Dict[str, Any] = {}
        if data.nickname:
            updates["nickname"] = data.nickname
        if data.avatar_url:
            updates["avatar_url"] = data.avatar_url
        if updates:
            user = await user_repo.update(user["id"], **updates) or user

    token = create_access_token(data={"sub": str(user["id"])})
    return TokenResponse(
        access_token=token,
        user=UserResponse(**user),
    )


@router.get("/me", response_model=UserResponse, summary="获取当前用户信息")
async def get_me(current_user: Dict = Depends(get_current_user)):
    return UserResponse(**current_user)


@router.put("/me", response_model=UserResponse, summary="更新用户信息")
async def update_me(
    data: UserUpdate,
    current_user: Dict = Depends(get_current_user),
    user_repo: UserRepository = Depends(get_user_repo),
):
    updates: Dict[str, Any] = {}
    if data.nickname is not None:
        updates["nickname"] = data.nickname
    if data.avatar_url is not None:
        updates["avatar_url"] = data.avatar_url

    if updates:
        user = await user_repo.update(current_user["id"], **updates)
        if user:
            return UserResponse(**user)

    return UserResponse(**current_user)

