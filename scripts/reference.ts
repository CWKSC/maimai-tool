// 用 tests/corpus 算出參考值，存成 src/core/load/reference.json：npm run reference
// 數字和原本的不同就升版號，因為所有分數都會跟著變
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assignHands } from '../src/core/hands/assign.ts';
import { byDimension, mean, type Reference, toCurve } from '../src/core/load/curve.ts';
import { DIMENSIONS, toLoads } from '../src/core/load/loads.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import { corpusFiles } from './corpus.ts';

const FILE = join(import.meta.dirname, '../src/core/load/reference.json');
/** 不到一分鐘的是片段，不當參考 */
const SHORTEST = 60;

/** 參考譜的中位數，取 4 位有效數字 */
export function makeReference(): Reference & { charts: number } {
  const raw: Reference = { parts: byDimension(() => 1), total: 1 };
  const averages = corpusFiles()
    .flatMap(({ source }) => parseCharts(source))
    .filter(({ events, end }) => end - events[0].time >= SHORTEST)
    .map((chart) => {
      const loads = toLoads(chart.events, assignHands(chart.events));
      const { first, last, parts } = toCurve(chart, loads, raw);
      return byDimension((dimension) => mean(parts[dimension].slice(first, last + 1)));
    });
  const parts = byDimension((dimension) => median(averages.map((chart) => chart[dimension])));
  const totals = averages.map((chart) =>
    mean(DIMENSIONS.map((dimension) => chart[dimension] / parts[dimension])),
  );
  return { charts: averages.length, parts, total: median(totals) };
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  const value = (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2;
  return Number(value.toPrecision(4));
}

if (import.meta.main) {
  const made = makeReference();
  const { version = 0, ...old } = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
  if (JSON.stringify(old) === JSON.stringify(made)) {
    console.log(`沒有變，還是第 ${version} 版`);
  } else {
    writeFileSync(FILE, `${JSON.stringify({ version: version + 1, ...made }, null, 2)}\n`);
    console.log(`第 ${version + 1} 版`, made);
  }
}
