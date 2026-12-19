"""
展示功能的扩展筛选接口

为StoryRepository添加高级筛选功能，支持时间范围、分类、标签等多维筛选
"""

from abc import abstractmethod, ABC
from datetime import datetime
from typing import Dict, Any, Optional, List, Tuple
from enum import Enum


class SortOrder(str, Enum):
    """排序方式"""
    ASC = "asc"
    DESC = "desc"


class StoryFilterField(str, Enum):
    """故事筛选字段"""
    CATEGORY = "category"
    TAGS_ANY = "tags_any"  # 包含任意指定标签
    TAGS_ALL = "tags_all"  # 包含所有指定标签
    HAS_VIDEO = "has_video"
    HAS_PHOTOS = "has_photos"
    HAPPENED_AT_GTE = "happened_at_gte"  # 大于等于
    HAPPENED_AT_LTE = "happened_at_lte"  # 小于等于
    CREATED_AT_GTE = "created_at_gte"
    CREATED_AT_LTE = "created_at_lte"
    TITLE_CONTAINS = "title_contains"
    DESCRIPTION_CONTAINS = "description_contains"


class ShowcaseStoryRepository(ABC):
    """展示功能增强的故事仓库接口"""
    
    @abstractmethod
    async def list_showcase_stories(
        self,
        user_id: int,
        filters: Optional[Dict[str, Any]] = None,
        limit: int = 50,
        offset: int = 0,
        order_by: str = "happened_at_desc",
        count_only: bool = False
    ) -> Tuple[List[Dict[str, Any]], int]:
        """
        获取展示用的故事列表
        
        Args:
            user_id: 用户ID
            filters: 筛选条件字典，支持以下键：
                - category: 分类（字符串）
                - categories: 多个分类（列表）
                - tags_any: 包含任意指定标签（列表）
                - tags_all: 包含所有指定标签（列表）
                - has_video: 是否包含视频（布尔值）
                - has_photos: 是否包含图片（布尔值）
                - happened_at_gte: 发生时间大于等于（ISO格式字符串）
                - happened_at_lte: 发生时间小于等于（ISO格式字符串）
                - title_contains: 标题包含（字符串）
                - description_contains: 描述包含（字符串）
            limit: 返回数量限制
            offset: 偏移量
            order_by: 排序方式，格式：字段_方向，如 "happened_at_desc"
            count_only: 是否只返回总数
        
        Returns:
            Tuple[List[故事数据], 总数]
        """
        ...
    
    @abstractmethod
    async def get_categories_summary(
        self,
        user_id: int,
        categories: Optional[List[str]] = None
    ) -> Dict[str, int]:
        """获取分类统计"""
        ...
    
    @abstractmethod
    async def get_popular_tags(
        self,
        user_id: int,
        limit: int = 10
    ) -> List[Tuple[str, int]]:
        """获取热门标签（标签名, 出现次数）"""
        ...
    
    @abstractmethod
    async def get_time_range_summary(
        self,
        user_id: int,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None
    ) -> Dict[str, Any]:
        """获取时间范围内的故事统计"""
        ...


# ─────────────────────────────────────────────────────────
# 辅助函数
# ─────────────────────────────────────────────────────────

def parse_order_by(order_by: str) -> Tuple[str, SortOrder]:
    """
    解析排序字符串
    
    Args:
        order_by: 格式如 "happened_at_desc", "created_at_asc"
    
    Returns:
        (字段名, 排序方向)
    """
    if "_" in order_by:
        field, direction = order_by.rsplit("_", 1)
        if direction.lower() in ["asc", "desc"]:
            return field, SortOrder(direction.lower())
    
    # 默认
    return "happened_at", SortOrder.DESC


def build_time_filter(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None
) -> Dict[str, str]:
    """构建时间筛选条件"""
    filters = {}
    if start_date:
        filters["happened_at_gte"] = start_date.isoformat()
    if end_date:
        filters["happened_at_lte"] = end_date.isoformat()
    return filters


def build_media_filter(
    has_video: Optional[bool] = None,
    has_photos: Optional[bool] = None
) -> Dict[str, Any]:
    """构建媒体类型筛选条件"""
    filters = {}
    if has_video is not None:
        filters["has_video"] = has_video
    if has_photos is not None:
        filters["has_photos"] = has_photos
    return filters


def build_category_filter(
    categories: Optional[List[str]] = None,
    category: Optional[str] = None
) -> Dict[str, Any]:
    """构建分类筛选条件"""
    if categories:
        if len(categories) == 1:
            return {"category": categories[0]}
        else:
            # 多个分类需要实现OR逻辑
            return {"categories": categories}
    elif category:
        return {"category": category}
    return {}


def build_tag_filter(
    tags: Optional[List[str]] = None,
    match_all: bool = False
) -> Dict[str, Any]:
    """构建标签筛选条件"""
    if not tags:
        return {}
    
    if match_all:
        return {"tags_all": tags}
    else:
        return {"tags_any": tags}