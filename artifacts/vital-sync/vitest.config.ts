import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts', 'src/**/__tests__/**/*.test.tsx', 'src/**/*.test.ts', 'src/**/*.test.tsx'],
    environmentOptions: {
      jsdom: {
        resources: 'usable',
      },
    },
    // Keep jsdom concurrency below the OOM threshold while still running files
    // in parallel. An unbounded pool can start several copies of the React and
    // framer-motion graph and lose a worker before its tests report a verdict.
    maxWorkers: 2,
    minWorkers: 2,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
