import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages 把網站放在 /<repo 名字>/ 底下
  base: '/maimai-tool/',
  plugins: [react()],
  build: {
    // 打包進網站的套件，授權聲明要跟著一起發布
    license: { fileName: 'licenses.md' },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
