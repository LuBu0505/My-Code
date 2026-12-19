"""
邀请码路由

- POST /invite/generate      - 已登录用户生成一个邀请码（一次性，未使用可重复生成）
- GET  /invite/my            - 查看自己生成的所有邀请码及其状态
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import random
import string
import json
import os
import asyncio

from app.core.security import get_current_user
from app.core.config import settings

router = APIRouter(prefix="/invite", tags=["邀请码"])


# ── 邀请码文件路径 ─────────────────────────────────────────
def _invite_path() -> str:
    os.makedirs(settings.resolved_json_data_dir, exist_ok=True)
    return os.path.join(settings.resolved_json_data_dir, "invite_codes.json")


_lock = asyncio.Lock()


def _read_codes() -> List[dict]:
    p = _invite_path()
    if not os.path.exists(p):
        return []
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_codes(codes: List[dict]):
    with open(_invite_path(), "w", encoding="utf-8") as f:
        json.dump(codes, f, ensure_ascii=False, indent=2, default=str)


def _gen_code(length: int = 8) -> str:
    """生成 8 位大写字母+数字的邀请码"""
    chars = string.ascii_uppercase + string.digits
    return "".join(random.choices(chars, k=length))


# ── 响应模型 ──────────────────────────────────────────────
class InviteCodeOut(BaseModel):
    code: str
    created_by: int       # 生成者 user_id
    used_by: Optional[int] = None   # 使用者 user_id，None=未使用
    used_at: Optional[str] = None
    created_at: str
    is_used: bool


# ── 生成邀请码 ────────────────────────────────────────────
@router.post("/generate", response_model=InviteCodeOut, summary="生成邀请码")
async def generate_invite(current_user: dict = Depends(get_current_user)):
    """每次调用生成一个全新邀请码（不限制生成次数，已使用的不可复用）"""
    async with _lock:
        codes = _read_codes()

        # 循环直到无碰撞
        existing_set = {c["code"] for c in codes}
        code_str = _gen_code()
        while code_str in existing_set:
            code_str = _gen_code()

        now = datetime.utcnow().isoformat()
        new_code = {
            "code":       code_str,
            "created_by": current_user["id"],
            "used_by":    None,
            "used_at":    None,
            "created_at": now,
        }
        codes.append(new_code)
        _write_codes(codes)

    return InviteCodeOut(**new_code, is_used=False)


# ── 我的邀请码列表 ────────────────────────────────────────
@router.get("/my", response_model=List[InviteCodeOut], summary="我的邀请码列表")
async def my_invites(current_user: dict = Depends(get_current_user)):
    async with _lock:
        codes = _read_codes()

    mine = [c for c in codes if c["created_by"] == current_user["id"]]
    # 最新的在前
    mine.sort(key=lambda c: c.get("created_at", ""), reverse=True)
    return [InviteCodeOut(**c, is_used=c["used_by"] is not None) for c in mine]
