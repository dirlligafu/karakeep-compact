import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import webExtension from 'vite-plugin-web-extension'
import inject from '@rollup/plugin-inject'
import path from 'path'
import { readFileSync } from 'fs'

// La version du manifest est reprise de package.json : une seule valeur à bumper
// (`npm version patch`), et le zip livré ne peut pas diverger du dépôt.
const pkgVersion = JSON.parse(readFileSync('./package.json', 'utf-8')).version as string

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    webExtension({
      additionalInputs: ['save/index.html', 'browser/popup.html'],
      transformManifest: (manifest) => ({ ...manifest, version: pkgVersion }),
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
