import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Semua panggilan /api diteruskan ke server backend (npm run server).
  server: { proxy: { '/api': 'http://localhost:3001' } },
  preview: { proxy: { '/api': 'http://localhost:3001' } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    globals: false,
    testTimeout: 10000,
    exclude: ['**/node_modules/**', '**/dist/**', 'server/**'],
  },
})
