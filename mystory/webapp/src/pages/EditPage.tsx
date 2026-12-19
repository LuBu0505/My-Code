import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { storiesApi, type Story } from '@/lib/api'
import { CATEGORIES } from '@/lib/utils'
import RichEditor from '@/components/RichEditor'
import toast from 'react-hot-toast'

export default function EditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [story, setStory] = useState<Story | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('生活')
  const [happenedAt, setHappenedAt] = useState('')
  const [description, setDescription] = useState('')
  const [richContent, setRichContent] = useState('<p></p>')
  const [useRich, setUseRich] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    storiesApi.get(Number(id))
      .then((res) => {
        const s = res.data
        setStory(s)
        setTitle(s.title || '')
        setCategory(s.category || '生活')
        setHappenedAt(s.happened_at ? s.happened_at.slice(0, 16) : new Date().toISOString().slice(0, 16))
        setDescription(s.description || '')
        setRichContent(s.rich_content || '<p></p>')
        setUseRich(!!(s.rich_content && s.rich_content !== '<p></p>'))
      })
      .catch(() => { toast.error('故事不存在'); navigate('/') })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!story || saving) return
    setSaving(true)
    try {
      await storiesApi.update(story.id, {
        title: title || undefined,
        description: useRich ? undefined : description,
        rich_content: useRich ? richContent : undefined,
        category,
        happened_at: new Date(happenedAt).toISOString(),
      })
      toast.success('已保存')
      navigate(`/stories/${story.id}`)
    } catch {
      toast.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer text-zinc-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">编辑故事</h1>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">标题</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-zinc-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">分类</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.filter((c) => c !== '全部').map((cat) => (
                <button key={cat} type="button" onClick={() => setCategory(cat)}
                  className={`px-3 py-1 rounded-full text-sm font-medium transition-all cursor-pointer ${category === cat ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}>
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">发生时间</label>
            <input type="datetime-local" value={happenedAt} onChange={(e) => setHappenedAt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-zinc-900" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-zinc-700">内容</label>
            <button type="button" onClick={() => setUseRich(!useRich)} className="text-xs text-blue-600 hover:underline cursor-pointer">
              切换到{useRich ? '纯文本' : '富文本'}
            </button>
          </div>
          {useRich ? (
            <RichEditor content={richContent} onChange={setRichContent} />
          ) : (
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-zinc-900 resize-none" />
          )}
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)}
            className="flex-1 py-2.5 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 font-medium text-sm transition-colors cursor-pointer">
            取消
          </button>
          <button type="submit" disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> 保存中…</> : '保存更改'}
          </button>
        </div>
      </form>
    </div>
  )
}
