import { defineConfig } from 'vite'

const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Content-Security-Policy': "connect-src 'self' blob: data:",
}

export default defineConfig({
  preview: { host: '127.0.0.1', headers },
})
