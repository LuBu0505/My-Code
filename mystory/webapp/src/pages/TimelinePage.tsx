import { useEffect, useRef, useState, useCallback } from 'react'
import { Loader2 } from 'lucide-react'
import { storiesApi, type StoryListItem } from '@/lib/api'
import { CATEGORIES, type Category } from '@/lib/utils'
import StoryCard from '@/components/StoryCard'
import toast from 'react-hot-toast'

export default function TimelinePage() {
  const [activeCategory, setActiveCategory] = useState<Category>('全部')
  const [stories, setStories] = useState<StoryListItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [initialDone, setInitialDone] = useState(false)
  const observerRef = useRef<HTMLDivElement>(null)

  const loadStories = useCallback(async (p: number, category: Category) => {
    if (loading) return
    setLoading(true)
    try {
      const res = await storiesApi.list({
        page: p,
        page_size: 10,
        category: category === '全部' ? undefined : category,
      })
      const data = res.data
      setStories((prev) => (p === 1 ? data.items : [...prev, ...data.items]))
      setHasMore(data.items.length === 10 && data.total > p * 10)
      setPage(p + 1)
    } catch {
      toast.error('加载失败')
    } finally {
      setLoading(false)
      setInitialDone(true)
    }
  }, [loading])

  // 切换分类时重置
  useEffect(() => {
    setStories([])
    setPage(1)
    setHasMore(true)
    setInitialDone(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory])

  // 初始加载（分类切换后触发）
  useEffect(() => {
    if (!initialDone && !loading) loadStories(1, activeCategory)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, initialDone])

  // 触底加载
  useEffect(() => {
    const el = observerRef.current
    if (!el || !initialDone) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading)
          loadStories(page, activeCategory)
      },
      { threshold: 0.1 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [loadStories, hasMore, loading, page, initialDone, activeCategory])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">时间线</h1>
        <p className="text-zinc-500 text-sm mt-0.5">按分类浏览你的故事</p>
      </div>

      {/* 分类 Tab */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-none">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer ${
              activeCategory === cat
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-zinc-600 border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 内容 */}
      {!initialDone ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
        </div>
      ) : stories.length === 0 ? (
        <div className="text-center py-20 text-zinc-500">
          <p className="text-lg font-medium">暂无{activeCategory === '全部' ? '' : activeCategory}故事</p>
        </div>
      ) : (
        <div className="space-y-4">
          {stories.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </div>
      )}

      <div ref={observerRef} className="h-4 mt-4" />
      {loading && initialDone && (
        <div className="flex justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
        </div>
      )}
      {!hasMore && stories.length > 0 && (
        <p className="text-center text-zinc-400 text-xs py-4">— 已加载全部 {stories.length} 条 —</p>
      )}
    </div>
  )
}
