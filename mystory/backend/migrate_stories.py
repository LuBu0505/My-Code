"""
数据迁移脚本：stories.json → 分片格式

用法：
    cd backend
    python migrate_stories.py

说明：
  - 读取旧版 data/stories.json（单文件格式）
  - 生成新版 data/stories_index.json + data/stories/shard_NNN.json
  - 原文件备份为 data/stories.json.bak，不会删除
  - 幂等：重复运行不会重复迁移（检测已有 stories_index.json）
"""

import os
import json
import sys
import shutil
from pathlib import Path

# ─── 配置（与 app/core/config.py 保持一致）───────────────
DATA_DIR   = Path(__file__).parent / "data"
SHARD_SIZE = 100
SHARD_DIR  = DATA_DIR / "stories"

OLD_FILE   = DATA_DIR / "stories.json"
INDEX_FILE = DATA_DIR / "stories_index.json"
BACKUP_FILE = DATA_DIR / "stories.json.bak"


def shard_no_for(story_id: int) -> int:
    return (story_id - 1) // SHARD_SIZE


def shard_path(shard_no: int) -> Path:
    return SHARD_DIR / f"shard_{shard_no:03d}.json"


def make_index_entry(story: dict) -> dict:
    return {
        "id":          story["id"],
        "user_id":     story["user_id"],
        "shard_no":    shard_no_for(story["id"]),
        "happened_at": story.get("happened_at", ""),
        "category":    story.get("category"),
        "title":       story.get("title"),
        "created_at":  story.get("created_at", ""),
    }


def main():
    print("=" * 50)
    print("  MyStory 故事数据迁移工具（v1 → v2 分片格式）")
    print("=" * 50)

    # 检查旧文件是否存在
    if not OLD_FILE.exists():
        print(f"\n✅ 未找到旧版 {OLD_FILE}，无需迁移。")
        print("   （如果是全新安装，直接启动即可）")
        return

    # 检查是否已经迁移过
    if INDEX_FILE.exists():
        print(f"\n⚠️  发现已有 {INDEX_FILE}，看起来已经迁移过了。")
        answer = input("   强制重新迁移？(y/N) ").strip().lower()
        if answer != "y":
            print("   已取消。")
            return

    # 读取旧数据
    print(f"\n📂 读取旧版数据：{OLD_FILE}")
    with open(OLD_FILE, "r", encoding="utf-8") as f:
        stories: list = json.load(f)

    print(f"   共 {len(stories)} 条故事")

    if not stories:
        print("   空数据，无需迁移。")
        return

    # 创建分片目录
    SHARD_DIR.mkdir(parents=True, exist_ok=True)

    # 按分片分组
    shards: dict[int, dict] = {}
    index_entries = []

    for story in stories:
        story_id = story["id"]
        sno = shard_no_for(story_id)
        shards.setdefault(sno, {})[str(story_id)] = story
        index_entries.append(make_index_entry(story))

    # 写入分片文件
    print(f"\n📝 写入 {len(shards)} 个分片文件...")
    for sno in sorted(shards.keys()):
        path = shard_path(sno)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(shards[sno], f, ensure_ascii=False, indent=2, default=str)
        count = len(shards[sno])
        id_min = min(int(k) for k in shards[sno])
        id_max = max(int(k) for k in shards[sno])
        print(f"   {path.name}  →  {count} 条  (id {id_min}~{id_max})")

    # 写入索引文件
    print(f"\n📋 写入索引文件：{INDEX_FILE}")
    with open(INDEX_FILE, "w", encoding="utf-8") as f:
        json.dump(index_entries, f, ensure_ascii=False, indent=2, default=str)
    print(f"   共 {len(index_entries)} 条索引")

    # 备份旧文件
    shutil.copy2(OLD_FILE, BACKUP_FILE)
    print(f"\n💾 旧文件已备份至：{BACKUP_FILE}")
    print("   （确认无误后可手动删除备份）")

    print("\n✅ 迁移完成！")
    print("   现在可以正常启动后端服务了。")
    print("=" * 50)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n已取消。")
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ 迁移失败：{e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
