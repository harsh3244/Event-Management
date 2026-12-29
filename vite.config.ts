import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'production-security-policy',
      apply: 'build',
      // GitHub Pages cannot set custom response headers. Keep dev HMR unaffected.
      transformIndexHtml() {
        return [{
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: "base-uri 'self'; object-src 'none'; form-action 'self'; script-src 'self' https://apis.google.com https://www.gstatic.com; img-src 'self' https: data: blob:",
          },
          injectTo: 'head-prepend' as const,
        }]
      },
    },
  ],
  base: process.env.VITE_BASE_PATH || '/',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/storage'],
          charts: ['recharts'],
          documents: ['jspdf', 'xlsx', 'qrcode'],
        },
      },
    },
  },
})
