import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'

// 直接读取 .env.production 文件（不依赖 loadEnv）
function loadEnvFile(envPath: string) {
  const env: Record<string, string> = {}
  
  if (fs.existsSync(envPath)) {
    // 使用 UTF-8 编码读取，然后移除 BOM
    let content = fs.readFileSync(envPath, 'utf-8')
    // 移除 BOM 标记
    if (content.charCodeAt(0) === 0xfeff) {
      content = content.slice(1)
    }
    
    content.split('\n').forEach(line => {
      const trimmed = line.trim()
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...valueParts] = trimmed.split('=')
        if (key) {
          env[key.trim()] = valueParts.join('=').trim()
        }
      }
    })
  }
  return env
}

export default defineConfig(({  }) => {
  // 总是从 .env.production 直接读取
  const envFile = path.resolve(process.cwd(), '.env.production')
  const env = loadEnvFile(envFile)
  
  const apiBase = env.VITE_API_BASE_URL || ''

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBase),
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
