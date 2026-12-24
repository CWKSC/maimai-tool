import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const CORPUS = join(import.meta.dirname, '../tests/corpus');

/** tests/corpus 的譜檔，照名字排 */
export function corpusFiles(): { name: string; file: string }[] {
  return readdirSync(CORPUS)
    .sort()
    .map((name) => ({ name, file: join(CORPUS, name, 'maidata.txt') }))
    .filter(({ file }) => existsSync(file));
}
