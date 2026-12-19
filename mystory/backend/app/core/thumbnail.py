"""
缩略图生成工具模块

- 图片：使用 Pillow 生成 300px JPEG 缩略图
- 视频：使用 ffmpeg 提取首帧，再用 Pillow 压缩为 300px JPEG

约定：缩略图统一存放在原文件同级目录的 thumbs/ 下，命名为 thumb_{原文件名}.jpg
"""

import os
import uuid
import asyncio
import subprocess
from typing import Optional

from app.core.config import settings


# 缩略图参数
THUMB_MAX_SIZE = 300
THUMB_QUALITY = 75

# 提取视频首帧时使用的中间帧尺寸（之后再交给 Pillow 压缩到 THUMB_MAX_SIZE）
FRAME_SCALE = "scale=640:480:force_original_aspect_ratio=decrease"


def resolve_media_path(file_path: str, file_url: str = "") -> str:
    """把媒体记录中的路径解析为本机可读的绝对路径。

    优先使用记录里的 file_path；若不存在（例如历史数据中是 Windows 反斜杠路径，
    或迁移到 Linux 后路径失效），则回退到根据 file_url 在 uploads 目录下拼接。

    Args:
        file_path: 媒体记录中的 file_path
        file_url: 媒体记录中的 file_url，如 /uploads/1/story_5/abc.jpg

    Returns:
        解析后的路径（可能仍然不存在，由调用方判断）
    """
    if file_path and os.path.exists(file_path):
        return file_path

    if file_url:
        rel = file_url.lstrip("/").replace("\\", "/")
        if rel.startswith("uploads/"):
            rel = rel[len("uploads/"):]
        candidate = os.path.join(settings.resolved_upload_dir, *rel.split("/"))
        if os.path.exists(candidate):
            return candidate

    return file_path


def _safe_remove(path: str) -> None:
    """删除临时文件，失败时忽略"""
    try:
        if os.path.exists(path):
            os.remove(path)
    except OSError:
        pass


def _thumb_path_for(file_path: str) -> str:
    """计算原文件对应的缩略图绝对路径（并确保 thumbs 目录存在）"""
    thumb_dir = os.path.join(os.path.dirname(file_path), "thumbs")
    os.makedirs(thumb_dir, exist_ok=True)

    original_basename = os.path.basename(file_path)
    thumb_basename = f"thumb_{original_basename}"
    if not thumb_basename.lower().endswith((".jpg", ".jpeg")):
        thumb_basename = os.path.splitext(thumb_basename)[0] + ".jpg"
    return os.path.join(thumb_dir, thumb_basename)


def _save_compressed_jpeg(src_path: str, thumb_path: str) -> None:
    """用 Pillow 把 src_path 压缩成不超过 THUMB_MAX_SIZE 的 JPEG"""
    from PIL import Image

    with Image.open(src_path) as img:
        thumb = img.copy()
        thumb.thumbnail((THUMB_MAX_SIZE, THUMB_MAX_SIZE), Image.LANCZOS)
        if thumb.mode in ("RGBA", "LA", "P"):
            thumb = thumb.convert("RGB")
        thumb.save(thumb_path, "JPEG", quality=THUMB_QUALITY)
        thumb.close()


def generate_image_thumbnail(file_path: str) -> Optional[str]:
    """为单张图片生成缩略图。

    Args:
        file_path: 原图绝对路径

    Returns:
        缩略图的绝对路径，失败返回 None
    """
    try:
        if not file_path or not os.path.exists(file_path):
            return None

        thumb_path = _thumb_path_for(file_path)

        # 已存在则跳过
        if os.path.exists(thumb_path):
            return thumb_path

        _save_compressed_jpeg(file_path, thumb_path)
        return thumb_path

    except Exception as e:
        print(f"[thumbnail] 图片缩略图生成失败: {e}")
        return None


def _extract_first_frame(file_path: str, frame_path: str) -> bool:
    """同步调用 ffmpeg 提取视频首帧，成功返回 True"""
    cmd = [
        "ffmpeg",
        "-y",                       # 覆盖输出
        "-ss", "0",                 # 跳到开头
        "-i", file_path,
        "-frames:v", "1",           # 只取一帧
        "-vf", FRAME_SCALE,
        "-q:v", "4",                # 高质量 JPEG
        frame_path,
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, timeout=30)
    except FileNotFoundError:
        print("[thumbnail] ffmpeg 未安装，无法生成视频缩略图")
        return False
    except subprocess.TimeoutExpired:
        print("[thumbnail] ffmpeg 提取视频首帧超时")
        return False

    if result.returncode != 0 or not os.path.exists(frame_path):
        stderr = result.stderr.decode(errors="replace")[:200] if result.stderr else ""
        print(f"[thumbnail] ffmpeg 提取失败 (code={result.returncode}): {stderr}")
        _safe_remove(frame_path)
        return False
    return True


async def generate_video_thumbnail(file_path: str) -> Optional[str]:
    """为视频文件提取首帧并生成缩略图。

    使用 ffmpeg 提取第一帧（放在线程池中执行，避免阻塞事件循环），
    再用 Pillow 压缩成统一尺寸的 JPEG。

    Args:
        file_path: 视频文件的绝对路径

    Returns:
        缩略图的绝对路径，失败返回 None
    """
    try:
        if not file_path or not os.path.exists(file_path):
            return None

        thumb_path = _thumb_path_for(file_path)

        # 已存在则跳过
        if os.path.exists(thumb_path):
            return thumb_path

        # 每次使用独立临时文件，避免并发生成时互相覆盖
        tmp_frame = os.path.join(
            os.path.dirname(thumb_path), f"tmp_frame_{uuid.uuid4().hex}.jpg"
        )
        try:
            ok = await asyncio.to_thread(_extract_first_frame, file_path, tmp_frame)
            if not ok:
                return None

            await asyncio.to_thread(_save_compressed_jpeg, tmp_frame, thumb_path)
        finally:
            _safe_remove(tmp_frame)

        return thumb_path

    except Exception as e:
        print(f"[thumbnail] 视频缩略图生成失败: {e}")
        return None


def compute_thumbnail_url(file_url: str, thumb_path: str) -> str:
    """根据原文件 file_url 和缩略图绝对路径计算缩略图 URL。

    Args:
        file_url: 原文件 URL，如 /uploads/1/story_5/abc.jpg
        thumb_path: 缩略图绝对路径

    Returns:
        缩略图 URL，如 /uploads/1/story_5/thumbs/thumb_abc.jpg
    """
    thumb_basename = os.path.basename(thumb_path)
    file_url_dir = os.path.dirname(file_url)
    return f"{file_url_dir}/thumbs/{thumb_basename}"


async def ensure_story_thumbnails(story: dict) -> bool:
    """为故事中缺少缩略图的媒体文件按需生成缩略图（懒生成）。

    读取故事时调用：如果某条媒体记录没有 thumbnail_url，则按需生成一张缩略图，
    并把 thumbnail_url 直接写入 story dict 的 media_files 中。返回是否有过更新。

    说明：
      - 缩略图文件本身会缓存到磁盘的 thumbs/ 目录，下次请求直接复用；
      - 此处不强制持久化回存储层（JSON / PostgreSQL 均可不改数据），
        因为重新计算缩略图 URL 的成本几乎为零。
    """
    updated = False
    for media in story.get("media_files") or []:
        # 已有缩略图则跳过
        if media.get("thumbnail_url"):
            continue

        file_path = media.get("file_path", "")
        file_url = media.get("file_url", "")
        file_type = media.get("file_type", "photo")

        if not file_url:
            continue

        # 兼容历史数据（如 Windows 反斜杠路径、相对路径）
        resolved_path = resolve_media_path(file_path, file_url)
        if not resolved_path:
            continue

        if file_type == "video":
            thumb_path = await generate_video_thumbnail(resolved_path)
        else:
            thumb_path = generate_image_thumbnail(resolved_path)

        if thumb_path:
            media["thumbnail_url"] = compute_thumbnail_url(file_url, thumb_path)
            updated = True

    return updated
