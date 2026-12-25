import { expect, test } from 'vitest';
import { corpusFiles } from '../scripts/corpus.ts';
import { analyzeCharts } from '../src/core/analyze.ts';
import { assignHands } from '../src/core/hands/assign.ts';
import { measureLoad } from '../src/core/load/measure.ts';
import { findPatterns } from '../src/core/patterns/find.ts';
import { findMotifs } from '../src/core/patterns/motifs.ts';
import { parseCharts } from '../src/core/simai/parse.ts';

test('一份檔案的每個難度，每一步都接對', () => {
  const { source } = corpusFiles().find(({ name }) => name === 'marbleblue')!;
  const results = analyzeCharts(source);
  expect(results.map(({ difficulty }) => difficulty)).toEqual(['MASTER', 'Re:MASTER']);
  parseCharts(source).forEach((chart, i) => {
    const hands = assignHands(chart.events);
    const patterns = findPatterns(chart, hands);
    expect(results[i]).toEqual({
      ...chart,
      hands,
      patterns,
      motifs: findMotifs(chart),
      ...measureLoad(chart, hands, patterns),
    });
    expect(results[i].motifs.length).toBeGreaterThan(0);
    expect(results[i].sections.some((section) => section.patterns.length > 0)).toBe(true);
  });
});

test('沒有譜就是空的', () => {
  expect(analyzeCharts('')).toEqual([]);
  expect(analyzeCharts('今天天氣很好')).toEqual([]);
});
