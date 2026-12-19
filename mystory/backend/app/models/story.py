from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Float, ForeignKey, JSON, Enum
)
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from app.database import Base


class MediaType(str, enum.Enum):
    photo = "photo"
    video = "video"


class Story(Base):
    __tablename__ = "stories"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    # 内容
    title = Column(String(200), nullable=True, comment="标题（可选）")
    description = Column(Text, nullable=True, comment="描述/感想")

    # 时间线
    happened_at = Column(DateTime, nullable=False, default=datetime.utcnow, comment="事件发生时间")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 地理位置
    latitude = Column(Float, nullable=True, comment="纬度")
    longitude = Column(Float, nullable=True, comment="经度")
    location_name = Column(String(200), nullable=True, comment="地点名称")
    address = Column(String(500), nullable=True, comment="详细地址")

    # 标签（JSON数组）
    tags = Column(JSON, default=list, comment="标签列表")

    # 分类和富文本
    category = Column(String(50), nullable=True, comment="故事分类：生活/工作/学习/运动/杂项")
    rich_content = Column(Text, nullable=True, comment="富文本内容（Quill Delta JSON字符串）")

    # 关联
    author = relationship("User", back_populates="stories")
    media_files = relationship("MediaFile", back_populates="story", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Story {self.id}: {self.title}>"


class MediaFile(Base):
    __tablename__ = "media_files"

    id = Column(Integer, primary_key=True, index=True)
    story_id = Column(Integer, ForeignKey("stories.id", ondelete="CASCADE"), nullable=False)

    file_type = Column(Enum(MediaType), nullable=False, comment="文件类型: photo/video")
    original_name = Column(String(255), nullable=True, comment="原始文件名")
    file_path = Column(String(512), nullable=False, comment="服务器存储路径")
    file_url = Column(String(512), nullable=False, comment="访问URL")
    file_size = Column(Integer, nullable=True, comment="文件大小(字节)")
    thumbnail_url = Column(String(512), nullable=True, comment="视频缩略图URL")
    duration = Column(Integer, nullable=True, comment="视频时长(秒)")
    width = Column(Integer, nullable=True, comment="宽度")
    height = Column(Integer, nullable=True, comment="高度")
    sort_order = Column(Integer, default=0, comment="排序")
    created_at = Column(DateTime, default=datetime.utcnow)

    story = relationship("Story", back_populates="media_files")

    def __repr__(self):
        return f"<MediaFile {self.file_type}: {self.original_name}>"
