import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(),],
  server: {
    port: 5173,
    strictPort: true,
    // The API runs separately in dev; proxying keeps it same-origin so the
    // session cookie just works, exactly like on Vercel.
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
})
