import { defineConfig, loadEnv } from 'vite'

// Vite 只用于本地开发服务；接后端后，在 .env.development 里设置 VITE_DEV_API_TARGET 即可代理 /api。
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    server: {
      host: true,
      port: 5173,
      open: '/patient-list.html',
      proxy: env.VITE_DEV_API_TARGET
        ? { '/api': { target: env.VITE_DEV_API_TARGET, changeOrigin: true } }
        : undefined
    }
  }
})
