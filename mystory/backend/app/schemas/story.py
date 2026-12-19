from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from enum import Enum


class MediaTypeEnum(str, Enum):
    photo = "photo"
    video = "video"


class MediaFileResponse(BaseModel):
    id: int
    file_type: MediaTypeEnum
    file_url: str
    thumbnail_url: Optional[str] = None
    original_name: Optional[str] = None
    file_size: Optional[int] = None
    duration: Optional[int] = None
    width: Optional[int] = None
    height: Optional[int] = None
    sort_order: int = 0

    class Config:
        from_attributes = True


class StoryCreate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    happened_at: Optional[datetime] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_name: Optional[str] = None
    address: Optional[str] = None
    tags: Optional[List[str]] = []
    category: Optional[str] = None   # 故事分类：生活/工作/学习/运动/杂项
    rich_content: Optional[str] = None  # 富文本内容（JSON字符串）


class StoryUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    happened_at: Optional[datetime] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_name: Optional[str] = None
    address: Optional[str] = None
    tags: Optional[List[str]] = None
    category: Optional[str] = None
    rich_content: Optional[str] = None  # 富文本内容（JSON字符串）


class StoryResponse(BaseModel):
    id: int
    title: Optional[str] = None
    description: Optional[str] = None
    happened_at: datetime
    created_at: datetime
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_name: Optional[str] = None
    address: Optional[str] = None
    tags: List[str] = []
    category: Optional[str] = None
    rich_content: Optional[str] = None  # 富文本内容（JSON字符串）
    media_files: List[MediaFileResponse] = []
    author_nickname: Optional[str] = None
    author_avatar: Optional[str] = None

    class Config:
        from_attributes = True


class StoryListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: List[StoryResponse]


class UploadResponse(BaseModel):
    file_id: int
    file_type: MediaTypeEnum
    file_url: str
    thumbnail_url: Optional[str] = None
    original_name: Optional[str] = None
    file_size: int
