// 分类常量和工具函数
export const CATEGORIES = ['全部', '生活', '工作', '学习', '运动', '杂项'] as const
export type Category = typeof CATEGORIES[number]

export const CATEGORY_COLORS: Record<string, string> = {
  生活: 'bg-rose-100 text-rose-700',
  工作: 'bg-blue-100 text-blue-700',
  学习: 'bg-amber-100 text-amber-700',
  运动: 'bg-green-100 text-green-700',
  杂项: 'bg-zinc-100 text-zinc-600',
}

export const getCategoryStyle = (category: string) =>
  CATEGORY_COLORS[category] || 'bg-zinc-100 text-zinc-600'

export const formatDate = (dateStr: string) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const days = Math.floor(diff / 86400000)
  if (days === 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days}天前`
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
}

export const formatFullDate = (dateStr: string) => {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
