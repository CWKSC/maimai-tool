import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** 打包進網站的套件，授權聲明要跟著一起發布 */
const LICENSES = 'licenses.md';
/** Vite 的清單只收網頁的程式用到的，Worker 和 CSS 用到的套件要自己加到這裡 */
const UNLISTED = ['fflate', '@fontsource/barlow'];

const unlistedLicenses: Plugin = {
  name: 'unlisted-licenses',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const list = bundle[LICENSES];
      if (list?.type !== 'asset') return this.error(`沒有 ${LICENSES}`);
      for (const name of UNLISTED) {
        const folder = join(import.meta.dirname, 'node_modules', name);
        const read = (file: string) => readFileSync(join(folder, file), 'utf8').trim();
        const { version, license } = JSON.parse(read('package.json'));
        list.source += `\n## ${name} - ${version} (${license})\n\n${read('LICENSE')}\n`;
      }
    },
  },
};

export default defineConfig({
  // GitHub Pages 把網站放在 /<repo 名字>/ 底下
  base: '/maimai-tool/',
  plugins: [react(), unlistedLicenses],
  build: {
    license: { fileName: LICENSES },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    // 有的測試要算完整批譜，GitHub 的機器又比較慢，預設的 5 秒不夠
    testTimeout: 60_000,
  },
});
