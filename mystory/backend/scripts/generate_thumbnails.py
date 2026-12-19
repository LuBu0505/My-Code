#!/usr/bin/env python3
"""
为已有媒体文件补生成缩略图（图片 + 视频）。

用法：
  cd backend
  python scripts/generate_thumbnails.py

会扫描所有 shard 文件中的 media_files，
为 thumbnail_url 为空的媒体（照片走 Pillow，视频走 ffmpeg 首帧）生成缩略图并回写数据。
"""

import asyncio
import json
import os
import sys

from pathlib import Path

# 将 backend/ 加入 sys.path，以便导入项目模块
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from app.core.thumbnail import (  # noqa: E402
    compute_thumbnail_url,
    generate_image_thumbnail,
    generate_video_thumbnail,
    resolve_media_path,
)


def _data_path(filename: str) -> str:
    """与 json_storage.py 保持一致的路径解析"""
    return os.path.join(settings.resolved_json_data_dir, filename)


def _read_json(filename: str, default=None):
    path = _data_path(filename)
    if not os.path.exists(path):
        return default if default is not None else {}
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, ValueError):
        return default if default is not None else {}


def _write_shard(shard_path: str, shard) -> None:
    """原子回写 shard 文件"""
    tmp_path = shard_path + ".tmp"
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(shard, f, ensure_ascii=False, indent=2, default=str)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, shard_path)
    except Exception:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise


async def _generate_for_media(media: dict) -> str | None:
    """为单条媒体记录生成缩略图，返回 thumbnail_url 或 None"""
    file_path = resolve_media_path(media.get("file_path", ""), media.get("file_url", ""))
    file_url = media.get("file_url", "")
    if not file_path or not file_url or not os.path.exists(file_path):
        print(f"  ⚠ 文件不存在: {media.get('file_path')}")
        return None

    if media.get("file_type") == "video":
        thumb_path = await generate_video_thumbnail(file_path)
    else:
        thumb_path = generate_image_thumbnail(file_path)

    return compute_thumbnail_url(file_url, thumb_path) if thumb_path else None


async def _process_shard(shard_no: int, story_ids: list[int], stats: dict) -> bool:
    """处理一个 shard，返回是否有改动"""
    shard_path = _data_path(f"stories/shard_{shard_no:03d}.json")
    if not os.path.exists(shard_path):
        return False

    try:
        with open(shard_path, "r", encoding="utf-8") as f:
            shard = json.load(f)
    except (json.JSONDecodeError, ValueError):
        print(f"  ⚠ shard_{shard_no:03d}.json 无法解析，跳过")
        return False

    changed = False

    for sid in story_ids:
        story = shard.get(str(sid))
        if not story:
            continue

        for media in story.get("media_files", []):
            if media.get("thumbnail_url"):
                stats["skipped"] += 1
                continue

            print(f"  处理: story_id={sid}, type={media.get('file_type')}, file={os.path.basename(media.get('file_path', ''))}")
            thumb_url = await _generate_for_media(media)
            if thumb_url:
                media["thumbnail_url"] = thumb_url
                stats["generated"] += 1
                changed = True
                print(f"    ✓ 已生成缩略图: {thumb_url}")
            else:
                stats["failed"] += 1

    if changed:
        _write_shard(shard_path, shard)
        print(f"  ✓ 已保存 shard_{shard_no:03d}.json")

    return changed


async def main():
    print("=" * 50)
    print("缩略图补生成工具（图片 + 视频）")
    print(f"  数据目录: {settings.resolved_json_data_dir}")
    print(f"  上传目录: {settings.resolved_upload_dir}")
    print("=" * 50)

    index = _read_json("stories_index.json", [])
    if not index:
        print("索引为空，无故事需要处理。")
        return

    # 按 shard 分组
    shard_groups: dict[int, list[int]] = {}
    for entry in index:
        sid = entry["id"]
        shard_no = entry.get("shard_no", (sid - 1) // 100)
        shard_groups.setdefault(shard_no, []).append(sid)

    stats = {"generated": 0, "skipped": 0, "failed": 0}

    for shard_no, story_ids in sorted(shard_groups.items()):
        await _process_shard(shard_no, story_ids, stats)

    print("\n" + "=" * 50)
    print(f"完成！生成 {stats['generated']} 个缩略图，跳过 {stats['skipped']} 个，失败 {stats['failed']} 个")
    print("=" * 50)


if __name__ == "__main__":
    asyncio.run(main())
