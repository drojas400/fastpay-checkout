import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    define: {
      // Same-origin by default: CloudFront routes /api to the backend in production
      // and the dev server proxies it locally, so no CORS is needed.
      __API_URL__: JSON.stringify(env.VITE_API_URL || '/api/v1'),
    },
    server: {
      proxy: {
        '/api': { target: env.VITE_DEV_API_TARGET || 'http://localhost:3001', changeOrigin: true },
      },
    },
  }
})
