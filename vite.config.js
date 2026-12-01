import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' makes the build work at any GitHub Pages path (user.github.io/any-repo-name/)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
})
