"""
故事管理路由

完全基于 StoryRepository 接口，不引用任何 SQLAlchemy / JSON 细节。
文件上传（保存到磁盘）的逻辑保留在此层，两种存储后端共用同一套文件处理代码。
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from typing import Dict, Any, Optional
from datetime import datetime
import os
import uuid
import aiofiles

from app.storage import get_story_repo
from app.storage.base import StoryRepository
from app.schemas.story import (
    StoryCreate, StoryUpdate, StoryResponse, StoryListResponse, UploadResponse,
)
from app.core.security import get_current_user
from app.core.config import settings
from app.core.thumbnail import (
    generate_image_thumbnail,
    generate_video_thumbnail,
    compute_thumbnail_url,
    ensure_story_thumbnails as _ensure_thumbnails,
)

router = APIRouter(prefix="/stories", tags=["故事"])


# ─────────────────────────────────────────────────────────
# 辅助：将存储层返回的 dict 转为 Pydantic 响应模型
# ─────────────────────────────────────────────────────────
def _to_story_response(d: Dict[str, Any]) -> StoryResponse:
    """将仓库层返回的字典安全地转为 StoryResponse"""
    # 处理 happened_at 字段
    happened_at = d.get("happened_at")
    if isinstance(happened_at, str):
        try:
            happened_at = datetime.fromisoformat(happened_at)
        except ValueError:
            happened_at = datetime.utcnow()
    elif happened_at is None:
        happened_at = datetime.utcnow()

    created_at = d.get("created_at")
    if isinstance(created_at, str):
        try:
            created_at = datetime.fromisoformat(created_at)
        except ValueError:
            created_at = datetime.utcnow()
    elif created_at is None:
        created_at = datetime.utcnow()

    return StoryResponse(
        id=d["id"],
        title=d.get("title"),
        description=d.get("description"),
        happened_at=happened_at,
        created_at=created_at,
        latitude=d.get("latitude"),
        longitude=d.get("longitude"),
        location_name=d.get("location_name"),
        address=d.get("address"),
        tags=d.get("tags") or [],
        category=d.get("category"),
        rich_content=d.get("rich_content"),
        media_files=d.get("media_files") or [],
        author_nickname=d.get("author_nickname"),
        author_avatar=d.get("author_avatar"),
    )


# ─────────────────────────────────────────────────────────
# 辅助：保存上传文件到磁盘（两种存储后端共用）
# ─────────────────────────────────────────────────────────
async def _save_upload_file(file: UploadFile, user_id: int, story_id: Optional[int] = None) -> Dict[str, Any]:
    """保存上传文件，返回文件元信息 dict。
    
    存储路径规则：
      - 有 story_id：uploads/{user_id}/story_{story_id}/{uuid}.ext
      - 无 story_id：uploads/{user_id}/temp/{uuid}.ext
    """
    file_ext = os.path.splitext(file.filename or "")[1] or ".bin"
    unique_filename = f"{uuid.uuid4().hex}{file_ext}"

    # 按 story_id 组织子文件夹
    if story_id is not None:
        sub_dir = os.path.join(settings.resolved_upload_dir, str(user_id), f"story_{story_id}")
        file_url = f"/uploads/{user_id}/story_{story_id}/{unique_filename}"
    else:
        sub_dir = os.path.join(settings.resolved_upload_dir, str(user_id), "temp")
        file_url = f"/uploads/{user_id}/temp/{unique_filename}"

    os.makedirs(sub_dir, exist_ok=True)
    file_path = os.path.join(sub_dir, unique_filename)

    content = await file.read()
    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    file_size = len(content)

    # 判断类型
    content_type = file.content_type or ""
    is_video = content_type.startswith("video/")
    file_type = "video" if is_video else "photo"

    width = height = duration = thumbnail_url = None

    if not is_video:
        # ── 图片：读取尺寸 + 用 Pillow 生成缩略图 ──
        try:
            from PIL import Image
            with Image.open(file_path) as img:
                width, height = img.size
        except Exception as e:
            print(f"读取图片尺寸失败: {e}")

        thumb_path = generate_image_thumbnail(file_path)
        if thumb_path:
            thumbnail_url = compute_thumbnail_url(file_url, thumb_path)
    else:
        # ── 视频：用 ffmpeg 提取首帧生成缩略图 ──
        duration = 0
        thumb_path = await generate_video_thumbnail(file_path)
        if thumb_path:
            thumbnail_url = compute_thumbnail_url(file_url, thumb_path)

    return {
        "file_type": file_type,
        "original_name": file.filename,
        "file_path": file_path,
        "file_url": file_url,
        "thumbnail_url": thumbnail_url,
        "file_size": file_size,
        "width": width,
        "height": height,
        "duration": duration,
    }


# ─────────────────────────────────────────────────────────
# 路由：故事 CRUD
# ─────────────────────────────────────────────────────────

@router.post("/", response_model=StoryResponse, summary="创建故事")
async def create_story(
    story_data: StoryCreate,
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    data = story_data.model_dump()
    # datetime 对象转 ISO 字符串，让 JSON 后端也能序列化
    if isinstance(data.get("happened_at"), datetime):
        data["happened_at"] = data["happened_at"].isoformat()
    elif data.get("happened_at") is None:
        data["happened_at"] = datetime.utcnow().isoformat()

    result = await story_repo.create(user_id=current_user["id"], data=data)
    return _to_story_response(result)


@router.get("/stats", summary="获取故事统计信息")
async def get_stats(
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    """⚠️ 此路由必须在 /{story_id} 之前注册，否则 'stats' 会被当成 story_id"""
    return await story_repo.get_stats(current_user["id"])


@router.get("/", response_model=StoryListResponse, summary="获取故事列表")
async def get_stories(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    sort_by: str = Query("created_at"),
    sort_order: str = Query("desc"),
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None, ge=1, le=12),
    category: Optional[str] = Query(None),   # 新增：按分类筛选
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    result = await story_repo.list_stories(
        user_id=current_user["id"],
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
        year=year,
        month=month,
        category=category,
    )

    # 读取时兜底：历史数据没有缩略图的，按需补生成一张
    for story in result["items"]:
        await _ensure_thumbnails(story)

    return StoryListResponse(
        total=result["total"],
        page=page,
        page_size=page_size,
        items=[_to_story_response(s) for s in result["items"]],
    )


@router.get("/{story_id}", response_model=StoryResponse, summary="获取故事详情")
async def get_story(
    story_id: int,
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    story = await story_repo.get_by_id(story_id, current_user["id"])
    if not story:
        raise HTTPException(status_code=404, detail="故事不存在或无权访问")

    # 读取时兜底：历史数据没有缩略图的，按需补生成一张
    await _ensure_thumbnails(story)

    return _to_story_response(story)


@router.put("/{story_id}", response_model=StoryResponse, summary="更新故事")
async def update_story(
    story_id: int,
    story_data: StoryUpdate,
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    data = story_data.model_dump(exclude_unset=True)
    if isinstance(data.get("happened_at"), datetime):
        data["happened_at"] = data["happened_at"].isoformat()

    updated = await story_repo.update(story_id, current_user["id"], data)
    if not updated:
        raise HTTPException(status_code=404, detail="故事不存在或无权访问")
    return _to_story_response(updated)


@router.delete("/{story_id}", summary="删除故事")
async def delete_story(
    story_id: int,
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    # 先取出故事（获取媒体文件路径用于删除实体文件）
    story = await story_repo.get_by_id(story_id, current_user["id"])
    if not story:
        raise HTTPException(status_code=404, detail="故事不存在或无权访问")

    # 删除磁盘上的实体文件（含缩略图），并清理空目录
    deleted_dirs = set()
    for media in story.get("media_files", []):
        fp = media.get("file_path")
        if fp and os.path.exists(fp):
            try:
                os.remove(fp)
                # 同时删除缩略图文件
                thumb_dir = os.path.join(os.path.dirname(fp), "thumbs")
                thumb_name = os.path.basename(fp)
                thumb_name_jpg = os.path.splitext(thumb_name)[0] + ".jpg"
                for possible_name in (f"thumb_{thumb_name}", f"thumb_{thumb_name_jpg}"):
                    thumb_path = os.path.join(thumb_dir, possible_name)
                    if os.path.exists(thumb_path):
                        try:
                            os.remove(thumb_path)
                        except Exception:
                            pass
                deleted_dirs.add(os.path.dirname(fp))
            except Exception as e:
                print(f"删除文件失败: {e}")
    # 清理已空的 story_xxx 子目录
    for d in deleted_dirs:
        try:
            if os.path.isdir(d) and not os.listdir(d):
                os.rmdir(d)
        except Exception:
            pass

    ok = await story_repo.delete(story_id, current_user["id"])
    if not ok:
        raise HTTPException(status_code=500, detail="删除失败")
    return {"message": "故事删除成功"}


# ─────────────────────────────────────────────────────────
# 路由：媒体文件上传
# ─────────────────────────────────────────────────────────

@router.post("/upload-media", response_model=UploadResponse, summary="上传媒体文件")
async def upload_media(
    file: UploadFile = File(...),
    story_id: Optional[int] = Form(None),
    current_user: Dict = Depends(get_current_user),
    story_repo: StoryRepository = Depends(get_story_repo),
):
    """上传图片或视频，返回文件访问 URL"""
    # 粗略文件大小预检（流式上传时可能为 0，不强制拦截）
    content_length = file.size or 0
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if content_length and content_length > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"文件大小超过限制（最大 {settings.MAX_FILE_SIZE_MB}MB）",
        )

    file_info = await _save_upload_file(file, current_user["id"], story_id=story_id)

    media = await story_repo.add_media(
        story_id=story_id,
        user_id=current_user["id"],
        media_data=file_info,
    )

    return UploadResponse(
        file_id=media["id"],
        file_type=media["file_type"],
        file_url=media["file_url"],
        thumbnail_url=media.get("thumbnail_url"),
        original_name=media.get("original_name"),
        file_size=media.get("file_size") or 0,
    )
