import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' makes the build work at any GitHub Pages path (user.github.io/any-repo-name/)
export default defineConfig({
  plugins: [react()],
  base: './',
})
