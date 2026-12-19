import { useEffect, useRef, useState, useCallback } from 'react'
import { PlusCircle, Loader2, Play, Calendar, Music, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { storiesApi, type StoryListItem } from '@/lib/api'
import StoryCard from '@/components/StoryCard'
import toast from 'react-hot-toast'

export default function HomePage() {
  const [stories, setStories] = useState<StoryListItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [initialDone, setInitialDone] = useState(false)
  const observerRef = useRef<HTMLDivElement>(null)

  const fetchMore = useCallback(async (p: number) => {
    if (loading || !hasMore) return
    setLoading(true)
    try {
      const res = await storiesApi.list({ page: p, page_size: 12 })
      const data = res.data
      setStories((prev) => (p === 1 ? data.items : [...prev, ...data.items]))
      setHasMore(data.items.length === 12 && data.total > p * 12)
      setPage(p + 1)
    } catch {
      toast.error('加载失败，请稍后重试')
    } finally {
      setLoading(false)
      setInitialDone(true)
    }
  }, [loading, hasMore])

  // 初始加载
  useEffect(() => { fetchMore(1) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // 触底加载
  useEffect(() => {
    const el = observerRef.current
    if (!el || !initialDone) return
    const obs = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting && hasMore && !loading) fetchMore(page) },
      { threshold: 0.1 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [fetchMore, hasMore, loading, page, initialDone])

  return (
    <div>
      {/* 展示功能特色卡片 */}
      <div className="mb-8">
        <div className="bg-gradient-to-r from-purple-500 to-pink-500 rounded-2xl p-6 text-white overflow-hidden relative">
          {/* 装饰元素 */}
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full opacity-50"></div>
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-white/10 rounded-full opacity-30"></div>
          
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
              <Sparkles className="w-8 h-8" />
              <h2 className="text-2xl font-bold">✨ 故事时光机</h2>
            </div>
            
            <p className="text-white/90 mb-6 max-w-2xl">
              创建沉浸式的故事展示体验，按时间筛选、分类过滤，添加背景音乐，
              通过精美的转场动画播放你的时光回忆。
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="flex items-center gap-3 bg-white/10 p-4 rounded-xl">
                <Calendar className="w-5 h-5" />
                <div>
                  <p className="font-semibold">时间筛选</p>
                  <p className="text-sm opacity-80">按1天到30天筛选</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 bg-white/10 p-4 rounded-xl">
                <Music className="w-5 h-5" />
                <div>
                  <p className="font-semibold">背景音乐</p>
                  <p className="text-sm opacity-80">上传个性化BGM</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 bg-white/10 p-4 rounded-xl">
                <Play className="w-5 h-5" />
                <div>
                  <p className="font-semibold">自动播放</p>
                  <p className="text-sm opacity-80">顺滑的转场动画</p>
                </div>
              </div>
            </div>
            
            <div className="flex gap-3">
              <Link
                to="/showcase"
                className="bg-white text-purple-600 hover:bg-white/90 font-semibold px-6 py-3 rounded-xl transition-all hover:scale-105 active:scale-95 inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5" />
                立即体验
              </Link>
              
              <Link
                to="/create"
                className="bg-transparent border-2 border-white/30 hover:border-white/60 text-white font-semibold px-6 py-3 rounded-xl transition-all hover:scale-105 active:scale-95 inline-flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-5 h-5" />
                先创建故事
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 页头 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">最近故事</h1>
          <p className="text-zinc-500 text-sm mt-0.5">记录每一个珍贵时刻</p>
        </div>
        <Link
          to="/create"
          className="hidden md:flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-full transition-colors cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          记录故事
        </Link>
      </div>

      {/* 故事列表 */}
      {!initialDone ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
        </div>
      ) : stories.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4" style={{ fontFamily: 'serif' }}>📖</div>
          <p className="text-zinc-500 text-lg font-medium">还没有故事</p>
          <p className="text-zinc-400 text-sm mt-1 mb-6">开始记录你的第一个美好瞬间吧</p>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-full transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            创建第一个故事
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stories.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </div>
      )}

      {/* 触底加载标记 */}
      <div ref={observerRef} className="h-4 mt-4" />
      {loading && initialDone && (
        <div className="flex justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
        </div>
      )}
      {!hasMore && stories.length > 0 && (
        <p className="text-center text-zinc-400 text-xs py-4">— 已加载全部 {stories.length} 条故事 —</p>
      )}
    </div>
  )
}
