import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2, Loader2, Clock, Tag } from 'lucide-react'
import { storiesApi, type Story } from '@/lib/api'
import { getCategoryStyle, formatFullDate } from '@/lib/utils'
import MediaGrid from '@/components/MediaGrid'
import toast from 'react-hot-toast'

export default function DetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [story, setStory] = useState<Story | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!id) return
    storiesApi.get(Number(id))
      .then((res) => setStory(res.data))
      .catch(() => { toast.error('故事不存在'); navigate('/') })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const handleDelete = async () => {
    if (!story || !confirm('确定要删除这个故事吗？此操作无法撤销。')) return
    setDeleting(true)
    try {
      await storiesApi.delete(story.id)
      toast.success('故事已删除')
      navigate('/')
    } catch {
      toast.error('删除失败')
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
      </div>
    )
  }

  if (!story) return null

  return (
    <div className="max-w-2xl mx-auto">
      {/* 顶部导航 */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-sm">返回</span>
        </button>
        <div className="flex items-center gap-2">
          <Link
            to={`/stories/${story.id}/edit`}
            className="p-2 rounded-full hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </Link>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="p-2 rounded-full hover:bg-red-50 text-zinc-500 hover:text-red-500 transition-colors cursor-pointer"
          >
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 故事内容 */}
      <article className="bg-white rounded-2xl border border-zinc-100 p-6">
        {/* 标题 */}
        {story.title && (
          <h1 className="text-2xl font-bold text-zinc-900 mb-3 leading-snug">{story.title}</h1>
        )}

        {/* 元信息 */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          {story.category && (
            <span className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${getCategoryStyle(story.category)}`}>
              <Tag className="w-3 h-3" />
              {story.category}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs text-zinc-400">
            <Clock className="w-3 h-3" />
            {formatFullDate(story.happened_at || story.created_at)}
          </span>
        </div>

        {/* 媒体宫格 */}
        {story.media_files?.length > 0 && (
          <div className="mb-5">
            <MediaGrid media={story.media_files} />
          </div>
        )}

        {/* 内容 */}
        {story.rich_content && story.rich_content !== '<p></p>' ? (
          <div
            className="prose prose-zinc prose-sm max-w-none text-zinc-700 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: story.rich_content }}
          />
        ) : story.description ? (
          <p className="text-zinc-700 leading-relaxed whitespace-pre-wrap">{story.description}</p>
        ) : (
          <p className="text-zinc-400 italic text-sm">这个故事没有文字记录</p>
        )}
      </article>

      {/* 底部时间戳 */}
      <p className="text-center text-zinc-400 text-xs mt-4">
        创建于 {formatFullDate(story.created_at)}
        {story.updated_at !== story.created_at && (
          <> · 最后编辑 {formatFullDate(story.updated_at)}</>
        )}
      </p>
    </div>
  )
}
