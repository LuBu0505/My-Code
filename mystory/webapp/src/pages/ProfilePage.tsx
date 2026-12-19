import { useEffect, useState } from 'react'
import { Loader2, BookOpen, Camera, Calendar, LogOut, KeyRound, Copy, Check, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { authApi, storiesApi, inviteApi, type InviteCode } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { formatDate } from '@/lib/utils'
import toast from 'react-hot-toast'

interface Stats {
  total_stories: number
  total_photos: number
  categories: Record<string, number>
}

export default function ProfilePage() {
  const { user, setUser, logout } = useAuthStore()
  const navigate = useNavigate()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  // 邀请码
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([])
  const [inviteLoading, setInviteLoading] = useState(false)
  const [genLoading, setGenLoading] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      authApi.getMe().then((r) => setUser(r.data)),
      storiesApi.stats().then((r) => setStats(r.data)),
    ]).finally(() => setLoading(false))
  }, [setUser])

  const loadInviteCodes = async () => {
    setInviteLoading(true)
    try {
      const res = await inviteApi.myList()
      setInviteCodes(res.data)
    } catch {
      toast.error('加载邀请码失败')
    } finally {
      setInviteLoading(false)
    }
  }

  const handleOpenInvite = () => {
    setShowInvite(true)
    loadInviteCodes()
  }

  const handleGenerate = async () => {
    setGenLoading(true)
    try {
      const res = await inviteApi.generate()
      toast.success(`已生成邀请码：${res.data.code}`)
      setInviteCodes((prev) => [res.data, ...prev])
    } catch {
      toast.error('生成失败')
    } finally {
      setGenLoading(false)
    }
  }

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(code)
      toast.success('邀请码已复制')
      setTimeout(() => setCopiedCode(null), 2000)
    })
  }

  const handleLogout = () => {
    logout()
    toast.success('已退出登录')
    navigate('/login')
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-zinc-900 mb-6">个人中心</h1>

      {/* 用户卡片 */}
      <div className="bg-white rounded-2xl border border-zinc-100 p-6 mb-4 flex items-center gap-4">
        {user?.avatar_url ? (
          <img src={user.avatar_url} className="w-16 h-16 rounded-full object-cover" alt="" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
            <span className="text-white text-2xl font-bold">
              {user?.nickname?.[0]?.toUpperCase() || 'U'}
            </span>
          </div>
        )}
        <div>
          <p className="font-semibold text-zinc-900 text-lg">{user?.nickname || '用户'}</p>
          <p className="text-zinc-400 text-sm">
            加入于 {user?.created_at ? formatDate(user.created_at) : '—'}
          </p>
        </div>
      </div>

      {/* 统计数据 */}
      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
        </div>
      ) : stats ? (
        <div className="grid grid-cols-3 gap-3 mb-4">
          {[
            { icon: BookOpen, label: '故事', value: stats.total_stories },
            { icon: Camera, label: '照片/视频', value: stats.total_photos },
            { icon: Calendar, label: '分类数', value: Object.keys(stats.categories ?? {}).length },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-white rounded-2xl border border-zinc-100 p-4 text-center">
              <Icon className="w-5 h-5 text-blue-500 mx-auto mb-1" />
              <p className="text-2xl font-bold text-zinc-900">{value}</p>
              <p className="text-xs text-zinc-500">{label}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* 分类分布 */}
      {stats && Object.keys(stats.categories ?? {}).length > 0 && (
        <div className="bg-white rounded-2xl border border-zinc-100 p-5 mb-4">
          <h2 className="font-semibold text-zinc-800 mb-3 text-sm">分类分布</h2>
          <div className="space-y-2">
            {Object.entries(stats.categories)
              .sort(([, a], [, b]) => b - a)
              .map(([cat, count]) => (
                <div key={cat} className="flex items-center gap-2">
                  <span className="text-sm text-zinc-700 w-12">{cat}</span>
                  <div className="flex-1 bg-zinc-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all"
                      style={{ width: `${(count / stats.total_stories) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-zinc-400 w-8 text-right">{count}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 邀请码入口 */}
      <button
        onClick={handleOpenInvite}
        className="w-full flex items-center justify-between py-3.5 px-5 rounded-2xl border border-zinc-200 hover:bg-zinc-50 transition-all cursor-pointer text-sm font-medium text-zinc-700 mb-3"
      >
        <span className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-blue-500" />
          邀请码管理
        </span>
        <span className="text-zinc-400">›</span>
      </button>

      {/* 邀请码面板 */}
      {showInvite && (
        <div className="bg-white rounded-2xl border border-zinc-100 p-5 mb-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-zinc-800 text-sm flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-blue-500" />
              我的邀请码
            </h2>
            <button
              onClick={handleGenerate}
              disabled={genLoading}
              className="flex items-center gap-1 text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 text-white px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              {genLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
              生成邀请码
            </button>
          </div>

          {inviteLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            </div>
          ) : inviteCodes.length === 0 ? (
            <p className="text-center text-zinc-400 text-sm py-6">还没有邀请码，点击"生成邀请码"创建</p>
          ) : (
            <div className="space-y-2">
              {inviteCodes.map((c) => (
                <div
                  key={c.code}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                    c.is_used
                      ? 'border-zinc-100 bg-zinc-50 opacity-60'
                      : 'border-blue-100 bg-blue-50'
                  }`}
                >
                  <div>
                    <span className="font-mono font-bold text-lg tracking-widest text-zinc-900">
                      {c.code}
                    </span>
                    <span
                      className={`ml-3 text-xs font-medium ${
                        c.is_used ? 'text-zinc-400' : 'text-blue-500'
                      }`}
                    >
                      {c.is_used ? '已使用' : '未使用'}
                    </span>
                  </div>
                  {!c.is_used && (
                    <button
                      onClick={() => handleCopy(c.code)}
                      className="p-1.5 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer text-blue-500"
                      title="复制邀请码"
                    >
                      {copiedCode === c.code ? (
                        <Check className="w-4 h-4 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 退出 */}
      <button
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-red-500 hover:border-red-200 transition-all cursor-pointer text-sm font-medium"
      >
        <LogOut className="w-4 h-4" />
        退出登录
      </button>
    </div>
  )
}
