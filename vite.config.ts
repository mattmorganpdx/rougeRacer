import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/.worktrees/**'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
