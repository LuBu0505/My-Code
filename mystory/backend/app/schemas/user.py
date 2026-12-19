from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class UserBase(BaseModel):
    nickname: Optional[str] = None
    avatar_url: Optional[str] = None


class UserCreate(UserBase):
    openid: str
    unionid: Optional[str] = None


class UserUpdate(UserBase):
    pass


class UserResponse(UserBase):
    id: int
    openid: str
    created_at: datetime

    class Config:
        from_attributes = True


class WxLoginRequest(BaseModel):
    code: str
    nickname: Optional[str] = None
    avatar_url: Optional[str] = None
    invite_code: Optional[str] = None   # 新用户注册时必填


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
