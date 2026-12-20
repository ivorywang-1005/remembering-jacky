import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the build works on GitHub Pages (any repo name) and from a plain folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
})
