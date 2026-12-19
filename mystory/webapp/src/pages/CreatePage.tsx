import { useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, X, Loader2, Image as Video, ArrowLeft } from 'lucide-react'
import { storiesApi } from '@/lib/api'
import { CATEGORIES } from '@/lib/utils'
import RichEditor from '@/components/RichEditor'
import toast from 'react-hot-toast'

interface UploadingFile {
  id: string
  file: File
  preview: string
  progress: number
  done: boolean
  error?: string
  mediaId?: number
}

export default function CreatePage() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('生活')
  const [happenedAt, setHappenedAt] = useState(
    new Date().toISOString().slice(0, 16)
  )
  const [richContent, setRichContent] = useState('<p></p>')
  const [description, setDescription] = useState('')
  const [useRich, setUseRich] = useState(false)
  const [files, setFiles] = useState<UploadingFile[]>([])
  const [storyId, setStoryId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // 先创建故事，再上传文件
  const ensureStory = useCallback(async (): Promise<number> => {
    if (storyId) return storyId
    const res = await storiesApi.create({
      title: title || undefined,
      description: useRich ? undefined : description,
      rich_content: useRich ? richContent : undefined,
      category,
      happened_at: new Date(happenedAt).toISOString(),
    })
    setStoryId(res.data.id)
    return res.data.id
  }, [storyId, title, description, richContent, useRich, category, happenedAt])

  const handleFiles = async (newFiles: FileList | null) => {
    if (!newFiles) return
    const arr = Array.from(newFiles).filter((f) => {
      if (f.type.startsWith('image/') || f.type.startsWith('video/')) return true
      toast.error(`不支持的文件类型：${f.name}`)
      return false
    })
    if (!arr.length) return

    const uploading: UploadingFile[] = arr.map((f) => ({
      id: Math.random().toString(36).slice(2),
      file: f,
      preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : '',
      progress: 0,
      done: false,
    }))
    setFiles((prev) => [...prev, ...uploading])

    let sid: number
    try {
      sid = await ensureStory()
    } catch {
      toast.error('创建故事失败，请检查后端服务')
      setFiles((prev) => prev.filter((f) => !uploading.find((u) => u.id === f.id)))
      return
    }

    // 并发上传
    await Promise.allSettled(
      uploading.map(async (uf) => {
        try {
          const res = await storiesApi.uploadMedia(sid, uf.file, (progress) => {
            setFiles((prev) =>
              prev.map((f) => (f.id === uf.id ? { ...f, progress } : f))
            )
          })
          setFiles((prev) =>
            prev.map((f) =>
              f.id === uf.id ? { ...f, progress: 100, done: true, mediaId: res.data.id } : f
            )
          )
        } catch {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === uf.id ? { ...f, error: '上传失败' } : f
            )
          )
        }
      })
    )
  }

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const f = prev.find((f) => f.id === id)
      if (f?.preview) URL.revokeObjectURL(f.preview)
      return prev.filter((f) => f.id !== id)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      let sid = storyId
      if (!sid) {
        const res = await storiesApi.create({
          title: title || undefined,
          description: useRich ? undefined : description,
          rich_content: useRich ? richContent : undefined,
          category,
          happened_at: new Date(happenedAt).toISOString(),
        })
        sid = res.data.id
      } else {
        // 更新已存在的草稿
        await storiesApi.update(sid, {
          title: title || undefined,
          description: useRich ? undefined : description,
          rich_content: useRich ? richContent : undefined,
          category,
          happened_at: new Date(happenedAt).toISOString(),
        })
      }
      toast.success('故事已保存！')
      navigate(`/stories/${sid}`)
    } catch {
      toast.error('保存失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }

  const pendingUploads = files.filter((f) => !f.done && !f.error)

  return (
    <div className="max-w-2xl mx-auto">
      {/* 顶部 */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer text-zinc-500"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">记录故事</h1>
          <p className="text-zinc-500 text-sm">留住这一刻的美好</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 标题 */}
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">标题（可选）</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="给这段故事起个名字…"
            className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-zinc-900 placeholder-zinc-400 text-sm"
          />
        </div>

        {/* 分类 + 时间 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">分类</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.filter((c) => c !== '全部').map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1 rounded-full text-sm font-medium transition-all cursor-pointer ${
                    category === cat
                      ? 'bg-blue-600 text-white'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">发生时间</label>
            <input
              type="datetime-local"
              value={happenedAt}
              onChange={(e) => setHappenedAt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-zinc-900"
            />
          </div>
        </div>

        {/* 内容 */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-zinc-700">内容</label>
            <button
              type="button"
              onClick={() => setUseRich(!useRich)}
              className="text-xs text-blue-600 hover:underline cursor-pointer"
            >
              切换到{useRich ? '纯文本' : '富文本'}
            </button>
          </div>
          {useRich ? (
            <RichEditor content={richContent} onChange={setRichContent} />
          ) : (
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="记录这一刻的故事…"
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-zinc-900 placeholder-zinc-400 resize-none"
            />
          )}
        </div>

        {/* 媒体上传 */}
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-2">照片 / 视频</label>

          {/* 上传区域 */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files) }}
            className="border-2 border-dashed border-zinc-200 rounded-xl p-6 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all"
          >
            <Upload className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
            <p className="text-sm text-zinc-500">点击或拖拽上传照片/视频</p>
            <p className="text-xs text-zinc-400 mt-1">支持 JPG、PNG、MP4 等格式</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          {/* 已选文件预览 */}
          {files.length > 0 && (
            <div className="grid grid-cols-4 gap-2 mt-3">
              {files.map((f) => (
                <div key={f.id} className="relative aspect-square rounded-lg overflow-hidden bg-zinc-100">
                  {f.file.type.startsWith('image/') ? (
                    <img src={f.preview} className="w-full h-full object-cover" alt="" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Video className="w-8 h-8 text-zinc-400" />
                    </div>
                  )}
                  {/* 上传进度 */}
                  {!f.done && !f.error && (
                    <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
                      <Loader2 className="w-5 h-5 text-white animate-spin" />
                      <span className="text-white text-xs mt-1">{f.progress}%</span>
                    </div>
                  )}
                  {f.error && (
                    <div className="absolute inset-0 bg-red-500/70 flex items-center justify-center">
                      <span className="text-white text-xs">失败</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile(f.id)}
                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full w-5 h-5 flex items-center justify-center hover:bg-black cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 提交 */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex-1 py-2.5 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 font-medium text-sm transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={submitting || pendingUploads.length > 0}
            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 disabled:text-zinc-400 text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {submitting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> 保存中…</>
            ) : pendingUploads.length > 0 ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> 上传中…</>
            ) : (
              '保存故事'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
