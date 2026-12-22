import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  devtools: {
    apply: 'serve',
  },
  plugins: [react()],
})