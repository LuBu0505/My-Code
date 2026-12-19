import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, KeyRound, ChevronDown, ChevronUp } from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const [nickname, setNickname] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [showInvite, setShowInvite] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nickname.trim()) return toast.error('请输入昵称')
    setLoading(true)
    try {
      const code = inviteCode.trim().toUpperCase() || undefined
      const res = await authApi.testLogin(nickname.trim(), code)
      login(res.data.access_token, res.data.user)
      toast.success(`欢迎，${res.data.user.nickname}！`)
      navigate('/')
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      if (detail?.includes('邀请码')) {
        toast.error(detail)
        setShowInvite(true)   // 自动展开邀请码区域
      } else {
        toast.error(detail || '登录失败，请检查后端服务是否启动')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-zinc-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl shadow-lg mb-4">
            <BookOpen className="w-8 h-8 text-white" strokeWidth={2} />
          </div>
          <h1
            className="text-4xl font-bold text-zinc-900"
            style={{ fontFamily: "'Caveat', cursive" }}
          >
            MyStory
          </h1>
          <p className="text-zinc-500 text-sm mt-1">记录每一刻的美好</p>
        </div>

        {/* 登录卡片 */}
        <div className="bg-white rounded-3xl shadow-sm border border-zinc-100 p-8">
          <h2 className="text-lg font-semibold text-zinc-900 mb-1">开始记录</h2>
          <p className="text-zinc-500 text-sm mb-6">输入昵称即可进入（开发模式）</p>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* 昵称 */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">你的昵称</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="例如：小明"
                className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-zinc-900 placeholder-zinc-400 text-sm transition-all"
                autoFocus
              />
            </div>

            {/* 邀请码折叠区 */}
            <div>
              <button
                type="button"
                onClick={() => setShowInvite((v) => !v)}
                className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                首次注册？填写邀请码
                {showInvite ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showInvite && (
                <div className="mt-2">
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="8 位邀请码（如 AB3D7FKZ）"
                    maxLength={8}
                    className="w-full px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-zinc-900 placeholder-zinc-400 text-sm font-mono tracking-widest transition-all"
                  />
                  <p className="text-xs text-zinc-400 mt-1">老用户无需填写邀请码</p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !nickname.trim()}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 disabled:text-zinc-400 text-white font-semibold rounded-xl transition-colors cursor-pointer text-sm"
            >
              {loading ? '登录中…' : '进入 MyStory'}
            </button>
          </form>
        </div>

        <p className="text-center text-zinc-400 text-xs mt-6">
          当前为开发模式，无需微信扫码
        </p>
      </div>
    </div>
  )
}
