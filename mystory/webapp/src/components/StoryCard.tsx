import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import type { StoryListItem } from '@/lib/api'
import { getCategoryStyle, formatDate } from '@/lib/utils'
import MediaGrid from './MediaGrid'

interface Props {
  story: StoryListItem
  showCategory?: boolean
}

export default function StoryCard({ story, showCategory = true }: Props) {
  return (
    <Link
      to={`/stories/${story.id}`}
      className="block bg-white rounded-2xl border border-zinc-100 hover:border-zinc-200 hover:shadow-md transition-all cursor-pointer p-4 group"
    >
      {/* 标题行 */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-zinc-900 text-base leading-snug group-hover:text-blue-600 transition-colors line-clamp-2">
          {story.title || '无标题'}
        </h3>
        <div className="flex items-center gap-1.5 shrink-0">
          {showCategory && story.category && (
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${getCategoryStyle(story.category)}`}>
              {story.category}
            </span>
          )}
        </div>
      </div>

      {/* 正文预览 */}
      {story.description && (
        <p className="text-zinc-500 text-sm leading-relaxed line-clamp-2 mb-3">
          {story.description}
        </p>
      )}

      {/* 媒体宫格 */}
      {story.media_files?.length > 0 && (
        <div className="mb-3" onClick={(e) => e.preventDefault()}>
          <MediaGrid media={story.media_files} />
        </div>
      )}

      {/* 底部时间 */}
      <div className="flex items-center gap-1 text-zinc-400 text-xs">
        <Clock className="w-3 h-3" />
        <span>{formatDate(story.happened_at || story.created_at)}</span>
      </div>
    </Link>
  )
}
