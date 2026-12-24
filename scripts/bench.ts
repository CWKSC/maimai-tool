// 量 tests/corpus 每張譜要算多久：npm run bench
import { readFileSync } from 'node:fs';
import { parseCharts } from '../src/core/simai/parse.ts';
import { corpusFiles } from './corpus.ts';

/** 每張最多可以花多少毫秒 */
const LIMIT = 100;
/** 每張跑幾次，取中位數 */
const ROUNDS = 5;

const files = corpusFiles().map(({ name, file }) => ({ name, source: readFileSync(file, 'utf8') }));
const results = files.flatMap(({ name, source }) => {
  const rounds = Array.from({ length: ROUNDS }, () => {
    const start = performance.now();
    const charts = parseCharts(source);
    return { ms: performance.now() - start, charts: charts.length };
  }).sort((a, b) => a.ms - b.ms);
  const { ms, charts } = rounds[Math.floor(ROUNDS / 2)];
  return { name, charts, ms: ms / charts };
});

results.sort((a, b) => b.ms - a.ms);
const charts = results.reduce((sum, result) => sum + result.charts, 0);
const total = results.reduce((sum, result) => sum + result.ms * result.charts, 0);
const [slowest] = results;
console.log(`${charts} 張，平均每張 ${(total / charts).toFixed(2)} 毫秒`);
console.log(`最慢的是 ${slowest.name}，每張 ${slowest.ms.toFixed(2)} 毫秒（上限 ${LIMIT}）`);
process.exitCode = slowest.ms > LIMIT ? 1 : 0;
