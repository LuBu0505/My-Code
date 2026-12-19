from sqlalchemy import Column, Integer, String, DateTime, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    openid = Column(String(128), unique=True, index=True, nullable=False, comment="微信OpenID")
    unionid = Column(String(128), nullable=True, comment="微信UnionID")
    nickname = Column(String(100), nullable=True, comment="微信昵称")
    avatar_url = Column(String(512), nullable=True, comment="头像URL")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关联故事
    stories = relationship("Story", back_populates="author", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<User {self.nickname}>"
