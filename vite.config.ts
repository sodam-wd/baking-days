import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base는 상대 경로: GitHub Pages(/baking-days/)와 로컬 preview 모두 동작
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
} as any);
