import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import ProtectedRoute from '@/components/ProtectedRoute'
import Layout from '@/components/Layout'
import LoginPage from '@/pages/LoginPage'
import HomePage from '@/pages/HomePage'
import TimelinePage from '@/pages/TimelinePage'
import CreatePage from '@/pages/CreatePage'
import DetailPage from '@/pages/DetailPage'
import EditPage from '@/pages/EditPage'
import ProfilePage from '@/pages/ProfilePage'
import ShowcasePage from '@/pages/ShowcasePage'

function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#18181B',
            color: '#FAFAFA',
            borderRadius: '12px',
            fontSize: '14px',
            fontFamily: "'Quicksand', sans-serif",
            fontWeight: 500,
          },
        }}
      />
      <Routes>
        {/* 公开路由 */}
        <Route path="/login" element={<LoginPage />} />

        {/* 受保护路由 */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout><Routes /></Layout>}>
            {/* 使用 Layout 包裹所有页面 */}
          </Route>

          <Route
            path="/"
            element={<Layout><HomePage /></Layout>}
          />
          <Route
            path="/timeline"
            element={<Layout><TimelinePage /></Layout>}
          />
          <Route
            path="/create"
            element={<Layout><CreatePage /></Layout>}
          />
          <Route
            path="/stories/:id"
            element={<Layout><DetailPage /></Layout>}
          />
          <Route
            path="/stories/:id/edit"
            element={<Layout><EditPage /></Layout>}
          />
          <Route
            path="/profile"
            element={<Layout><ProfilePage /></Layout>}
          />
          <Route
            path="/showcase"
            element={<Layout><ShowcasePage /></Layout>}
          />
        </Route>

        {/* 默认跳转 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
