import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained dist/index.html so the booth runs offline from file:// (ES modules are blocked there).
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  test: { environment: 'jsdom', include: ['app/**/*.test.ts'] },
} as any);
