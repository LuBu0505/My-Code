import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Home, Clock, PlusCircle, User, BookOpen, LogOut, Play } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import toast from 'react-hot-toast'

const navItems = [
  { to: '/', icon: Home, label: '首页' },
  { to: '/timeline', icon: Clock, label: '时间线' },
  { to: '/showcase', icon: Play, label: '展示' },
  { to: '/profile', icon: User, label: '我的' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    toast.success('已退出登录')
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-zinc-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 cursor-pointer">
            <BookOpen className="w-5 h-5 text-blue-600" strokeWidth={2} />
            <span className="font-bold text-lg text-zinc-900 tracking-tight" style={{ fontFamily: "'Caveat', cursive" }}>
              MyStory
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/create"
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-1.5 rounded-full transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              记录故事
            </Link>
            {user && (
              <button
                onClick={handleLogout}
                className="p-1.5 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer rounded-full hover:bg-zinc-100"
                title="退出登录"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 主内容 */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6">
        {children}
      </main>

      {/* 底部导航（移动端） */}
      <nav className="md:hidden sticky bottom-0 z-50 bg-white border-t border-zinc-100">
        <div className="flex">
          {navItems.map(({ to, icon: Icon, label }) => {
            const active = location.pathname === to
            return (
              <Link
                key={to}
                to={to}
                className={`flex-1 flex flex-col items-center gap-0.5 py-2 transition-colors cursor-pointer ${
                  active ? 'text-blue-600' : 'text-zinc-400 hover:text-zinc-700'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 1.8} />
                <span className="text-[10px] font-medium">{label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
