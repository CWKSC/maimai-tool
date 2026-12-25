// 量 tests/corpus 每張譜要算多久：npm run bench
import { assignHands } from '../src/core/hands/assign.ts';
import { measureLoad } from '../src/core/load/measure.ts';
import { findPatterns } from '../src/core/patterns/find.ts';
import { findMotifs } from '../src/core/patterns/motifs.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import { corpusFiles } from './corpus.ts';

/** 每張最多可以花多少毫秒 */
const LIMIT = 100;
/** 每張跑幾次，取中位數 */
const ROUNDS = 5;

const STEPS = ['解析', '左右手', '有名字的配置', '重複的配置', '難度與分段'];

const results = corpusFiles().flatMap(({ name, source }) => {
  const charts = parseCharts(source);
  const parse = measure(() => parseCharts(source)) / charts.length;
  return charts.map((chart) => {
    const hands = assignHands(chart.events);
    const patterns = findPatterns(chart, hands);
    const steps = [
      parse,
      measure(() => assignHands(chart.events)),
      measure(() => findPatterns(chart, hands)),
      measure(() => findMotifs(chart)),
      measure(() => measureLoad(chart, hands, patterns)),
    ];
    return { name: `${name} ${chart.difficulty}`, steps, total: sum(steps) };
  });
});

for (const [i, step] of STEPS.entries()) {
  const average = sum(results.map(({ steps }) => steps[i])) / results.length;
  console.log(`${step}：平均每張 ${average.toFixed(2)} 毫秒`);
}
const slowest = results.reduce((a, b) => (b.total > a.total ? b : a));
console.log(
  `${results.length} 張裡最慢的是 ${slowest.name}，共 ${slowest.total.toFixed(1)} 毫秒（上限 ${LIMIT}）`,
);
process.exitCode = slowest.total > LIMIT ? 1 : 0;

function measure(run: () => unknown): number {
  const rounds = Array.from({ length: ROUNDS }, () => {
    const start = performance.now();
    run();
    return performance.now() - start;
  });
  return rounds.sort((a, b) => a - b)[Math.floor(ROUNDS / 2)];
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}
