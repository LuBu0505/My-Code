"""
存储后端抽象层（Repository 模式）

定义了 UserRepository 和 StoryRepository 两个抽象基类。
JSON 存储和 PostgreSQL 存储各自实现这些接口，
API 路由层只依赖接口，不感知底层存储类型。
"""

from abc import ABC, abstractmethod
from typing import List, Optional, Dict, Any
from datetime import datetime


# ──────────────────────────────────────────────
# 轻量数据字典类型别名（Repository 层使用 plain dict）
# ──────────────────────────────────────────────
UserDict = Dict[str, Any]
StoryDict = Dict[str, Any]
MediaDict = Dict[str, Any]
StatsDict = Dict[str, Any]


class UserRepository(ABC):
    """用户数据仓库抽象接口"""

    @abstractmethod
    async def get_by_id(self, user_id: int) -> Optional[UserDict]:
        """根据 ID 获取用户"""
        ...

    @abstractmethod
    async def get_by_openid(self, openid: str) -> Optional[UserDict]:
        """根据 openid 获取用户"""
        ...

    @abstractmethod
    async def create(
        self,
        openid: str,
        unionid: Optional[str] = None,
        nickname: Optional[str] = None,
        avatar_url: Optional[str] = None,
    ) -> UserDict:
        """创建用户"""
        ...

    @abstractmethod
    async def update(self, user_id: int, **fields) -> Optional[UserDict]:
        """更新用户字段"""
        ...


class StoryRepository(ABC):
    """故事数据仓库抽象接口"""

    @abstractmethod
    async def create(self, user_id: int, data: Dict[str, Any]) -> StoryDict:
        """创建故事"""
        ...

    @abstractmethod
    async def get_by_id(self, story_id: int, user_id: int) -> Optional[StoryDict]:
        """获取指定故事（需校验 owner）"""
        ...

    @abstractmethod
    async def list_stories(
        self,
        user_id: int,
        page: int = 1,
        page_size: int = 10,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        year: Optional[int] = None,
        month: Optional[int] = None,
        category: Optional[str] = None,
    ) -> Dict[str, Any]:
        """分页获取故事列表，返回 {total, items}"""
        ...

    @abstractmethod
    async def update(self, story_id: int, user_id: int, data: Dict[str, Any]) -> Optional[StoryDict]:
        """更新故事"""
        ...

    @abstractmethod
    async def delete(self, story_id: int, user_id: int) -> bool:
        """删除故事，返回是否成功"""
        ...

    @abstractmethod
    async def add_media(self, story_id: Optional[int], user_id: int, media_data: Dict[str, Any]) -> MediaDict:
        """添加媒体文件记录"""
        ...

    @abstractmethod
    async def get_stats(self, user_id: int) -> StatsDict:
        """获取统计信息"""
        ...
