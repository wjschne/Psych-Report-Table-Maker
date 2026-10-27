import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './', // relative paths so the built site works from any folder or static host
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
