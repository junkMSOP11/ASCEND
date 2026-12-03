import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// Mode `e2e` mengganti client Supabase dengan mock in-memory untuk pengujian UI. Tidak dipakai di produksi.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    alias: [
      ...(mode === 'e2e' ? [{ find: '@/lib/supabase', replacement: path.resolve(__dirname, 'tests/e2e/mockSupabase.ts') }] : []),
      { find: '@', replacement: path.resolve(__dirname, 'src') },
    ],
  },
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts'], testTimeout: 30000, environment: 'node' },
}))
