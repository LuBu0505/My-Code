import { useState } from 'react'
import { getMediaUrl, getThumbUrl, type MediaFile } from '@/lib/api'
import { X, ChevronLeft, ChevronRight, Play } from 'lucide-react'

interface Props {
  media: MediaFile[]
  className?: string
}

// 宫格媒体展示（和小程序一致）
export default function MediaGrid({ media, className = '' }: Props) {
  const [lightbox, setLightbox] = useState<number | null>(null)
  if (!media.length) return null

  const count = media.length
  const gridClass =
    count === 1
      ? 'grid-cols-1'
      : count === 2
      ? 'grid-cols-2'
      : 'grid-cols-3'

  const shown = count > 9 ? media.slice(0, 9) : media
  const extra = count > 9 ? count - 9 : 0

  return (
    <>
      <div className={`grid gap-1 ${gridClass} ${className}`}>
        {shown.map((m, i) => (
          <div
            key={m.id}
            className="relative aspect-square overflow-hidden bg-zinc-100 rounded cursor-pointer"
            onClick={() => setLightbox(i)}
          >
            {m.file_type === 'video' ? (
              <>
                {m.thumbnail_url ? (
                  <img src={getMediaUrl(m.thumbnail_url)} className="w-full h-full object-cover" alt="" />
                ) : (
                  <div className="w-full h-full bg-zinc-200 flex items-center justify-center">
                    <Play className="w-8 h-8 text-zinc-400" />
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <div className="bg-white/90 rounded-full p-2">
                    <Play className="w-4 h-4 text-zinc-800" fill="currentColor" />
                  </div>
                </div>
              </>
            ) : (
              <img
                src={getThumbUrl(m)}
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                alt=""
                loading="lazy"
              />
            )}
            {/* +N 遮罩 */}
            {extra > 0 && i === 8 && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <span className="text-white font-bold text-xl">+{extra}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 灯箱 */}
      {lightbox !== null && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center"
          onClick={() => setLightbox(null)}
        >
          <button
            className="absolute top-4 right-4 text-white/70 hover:text-white cursor-pointer"
            onClick={() => setLightbox(null)}
          >
            <X className="w-7 h-7" />
          </button>

          {lightbox > 0 && (
            <button
              className="absolute left-4 text-white/70 hover:text-white cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setLightbox(lightbox - 1) }}
            >
              <ChevronLeft className="w-8 h-8" />
            </button>
          )}
          {lightbox < media.length - 1 && (
            <button
              className="absolute right-4 text-white/70 hover:text-white cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setLightbox(lightbox + 1) }}
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          )}

          <div className="max-w-4xl max-h-[90vh] w-full px-16" onClick={(e) => e.stopPropagation()}>
            {media[lightbox].file_type === 'video' ? (
              <video
                src={getMediaUrl(media[lightbox].file_url)}
                controls
                autoPlay
                className="max-h-[80vh] mx-auto rounded-lg"
              />
            ) : (
              <img
                src={getMediaUrl(media[lightbox].file_url)}
                className="max-h-[80vh] mx-auto object-contain rounded-lg"
                alt=""
              />
            )}
            <p className="text-center text-white/50 text-sm mt-2">
              {lightbox + 1} / {media.length}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
