import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

function resolveOptionalPath(filePath, root) {
  if (!filePath) return ''
  return path.isAbsolute(filePath) ? filePath : path.resolve(root, filePath)
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const frontendPort = Number(env.FRONTEND_PORT || env.VITE_FRONTEND_PORT || 5173)
  const backendPort = Number(env.BACKEND_PORT || env.PORT || env.VITE_BACKEND_PORT || 5000)
  const pfxPath = resolveOptionalPath(env.VITE_HTTPS_PFX_PATH || env.HTTPS_PFX_PATH, '.')
  const httpsOptions = pfxPath && fs.existsSync(pfxPath)
    ? {
      pfx: fs.readFileSync(pfxPath),
      passphrase: env.VITE_HTTPS_PFX_PASSWORD || env.HTTPS_PFX_PASSWORD || undefined,
    }
    : undefined

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: frontendPort,
      strictPort: true,
      ...(httpsOptions ? { https: httpsOptions } : {}),
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || `https://127.0.0.1:${backendPort}`,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    preview: {
      host: '0.0.0.0',
      port: frontendPort,
      strictPort: true,
      ...(httpsOptions ? { https: httpsOptions } : {}),
    },
  }
})
