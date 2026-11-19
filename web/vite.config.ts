import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './', // relative paths so the built site works from any folder or static host
  // Keep Vite's dependency cache outside Dropbox: Dropbox locks files while syncing,
  // which makes Vite's cache rename fail with EBUSY and stops the dev server from loading.
  cacheDir: join(tmpdir(), 'vite-psych-report-table-maker'),
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
