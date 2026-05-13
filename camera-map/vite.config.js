import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom', '@react-leaflet/core', 'leaflet'],
  },
  server: {
    proxy: {
      '/kapi': {
        target: 'https://livestream.pattaya.go.th',
        changeOrigin: true,
        secure: true,
      },
      '/livestream': {
        target: 'https://livestream.pattaya.go.th',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/livestream/, ''),
      },
    },
  },
})
