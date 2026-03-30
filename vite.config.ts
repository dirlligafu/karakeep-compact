import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import webExtension from 'vite-plugin-web-extension'
import inject from '@rollup/plugin-inject'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    webExtension({
      additionalInputs: ['save/index.html', 'browser/popup.html'],
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      plugins: [inject({ React: 'react' })],
    },
  },
})
