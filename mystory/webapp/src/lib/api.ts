// API 请求层 - 统一管理所有后端请求
//
// 开发环境：baseURL = '/api/v1'，Vite 代理转发到 http://localhost:8000
// 生产环境：baseURL 由 VITE_API_BASE_URL 环境变量控制
//   在 webapp/.env.production 中配置：
//   VITE_API_BASE_URL=https://mystory-api.azurewebsites.net

import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_BASE_URL
  ? `${import.meta.env.VITE_API_BASE_URL}/api/v1`
  : '/api/v1'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
})

// 请求拦截器：自动附带 token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// 响应拦截器：401 跳登录
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// ── 类型定义 ────────────────────────────────────────────────

export interface User {
  id: number
  openid: string
  nickname: string
  avatar_url: string
  created_at: string
}

export interface MediaFile {
  id: number
  file_type: 'photo' | 'video'
  file_path: string
  file_url: string
  thumbnail_url?: string
  file_size: number
  width?: number
  height?: number
  sort_order: number
}

export interface Story {
  id: number
  user_id: number
  title: string
  description: string
  rich_content?: string
  category: string
  happened_at: string
  media_files: MediaFile[]
  created_at: string
  updated_at: string
}

export interface StoryListItem {
  id: number
  user_id: number
  title: string
  description: string
  category: string
  happened_at: string
  media_files: MediaFile[]
  created_at: string
}

export interface StoryListResponse {
  items: StoryListItem[]
  total: number
  page: number
  page_size: number
}

// ── 邀请码 ───────────────────────────────────────────────

export interface InviteCode {
  code: string
  created_by: number
  used_by: number | null
  used_at: string | null
  created_at: string
  is_used: boolean
}

export const inviteApi = {
  generate: () => api.post<InviteCode>('/invite/generate', {}),
  myList: () => api.get<InviteCode[]>('/invite/my'),
}

// ── Auth ────────────────────────────────────────────────────

export const authApi = {
  // 开发模式：测试登录（新用户可带邀请码）
  testLogin: (username: string, inviteCode?: string) =>
    api.post<{ access_token: string; user: User }>('/auth/wx-login', {
      code: `test_code_${username}`,
      nickname: username,
      invite_code: inviteCode || undefined,
    }),
  getMe: () => api.get<User>('/auth/me'),
  updateMe: (data: Partial<User>) => api.put<User>('/auth/me', data),
}

// ── Stories ─────────────────────────────────────────────────

export const storiesApi = {
  list: (params: {
    page?: number
    page_size?: number
    category?: string
    user_id?: number
  }) => api.get<StoryListResponse>('/stories/', { params }),

  get: (id: number) => api.get<Story>(`/stories/${id}`),

  create: (data: {
    title?: string
    description?: string
    rich_content?: string
    category?: string
    happened_at?: string
  }) => api.post<Story>('/stories/', data),

  update: (id: number, data: Partial<Story>) =>
    api.put<Story>(`/stories/${id}`, data),

  delete: (id: number) => api.delete(`/stories/${id}`),

  uploadMedia: (storyId: number, file: File, onProgress?: (p: number) => void) => {
    const form = new FormData()
    form.append('file', file)
    form.append('story_id', String(storyId))
    return api.post<MediaFile>('/stories/upload-media', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) {
          onProgress(Math.round((e.loaded / e.total) * 100))
        }
      },
    })
  },

  stats: () => api.get('/stories/stats'),
}

// ── 媒体 URL 工具 ────────────────────────────────────────────

// 媒体文件（图片/视频）来自后端服务器，需要拼接后端 Base URL
// 生产环境：VITE_API_BASE_URL=https://mystory-api.azurewebsites.net
export const MEDIA_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

export const getMediaUrl = (url: string) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  // 相对路径（如 /uploads/xxx）：开发时走 Vite 代理，生产时需拼接后端域名
  return `${MEDIA_BASE_URL}${url.startsWith('/') ? url : `/${url}`}`
}

/** 获取缩略图 URL，优先使用 thumbnail_url，无则降级 file_url */
export const getThumbUrl = (media: MediaFile) => {
  return media.thumbnail_url ? getMediaUrl(media.thumbnail_url) : getMediaUrl(media.file_url)
}
