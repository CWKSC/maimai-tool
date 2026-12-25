import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../scripts/corpus.ts';
import { turnEvent } from '../src/core/geometry.ts';
import { assignHands } from '../src/core/hands/assign.ts';
import { findPatterns } from '../src/core/patterns/find.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import type { Chart, PatternHit, PatternRule, Turn } from '../src/core/types.ts';
import { PATTERN_PHRASES } from './phrases/patterns.ts';

const patternsOf = (chart: Chart) => findPatterns(chart, assignHands(chart.events));
const turned = (chart: Chart, turn: Turn): Chart => ({
  ...chart,
  events: chart.events.map((event) => turnEvent(event, turn)),
});

/** 這兩種看左右手，轉 90 度就不一樣了；其他的怎麼轉都一樣 */
const BY_HAND: PatternRule[] = ['大位移', '反手'];
const EVERY_TURN = [false, true].flatMap((mirror) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((rotate) => ({ rotate, mirror })),
);
const UPRIGHT = EVERY_TURN.filter(({ rotate }) => rotate % 4 === 0);

describe.each(Object.entries(PATTERN_PHRASES))('%s', (name, { hit, miss }) => {
  const rule = name as PatternRule;
  const turns = BY_HAND.includes(rule) ? UPRIGHT : EVERY_TURN;
  const times = (text: string) =>
    turns.map((turn) => {
      const found = patternsOf(turned(parseCharts(text)[0], turn));
      return found.filter((pattern) => pattern.rule === rule).length;
    });

  test.each(hit)('該中：%s', (_, text) => {
    expect(times(text)).toEqual(turns.map(() => 1));
  });
  test.each(miss)('不該中：%s', (_, text) => {
    expect(times(text)).toEqual(turns.map(() => 0));
  });
});

test('反手：要有兩個時間點，兩手都可以的、隔太久的不算', () => {
  /** 假裝每個音都交叉 */
  const count = (text: string, margin: number) => {
    const [chart] = parseCharts(text);
    const hands = assignHands(chart.events).map((hint) => ({ ...hint, crossing: true, margin }));
    return findPatterns(chart, hands).filter(({ rule }) => rule === '反手').length;
  };
  expect(count('(120){4}A1,B1,', 1)).toBe(1);
  expect(count('(120){4}A1/B1,', 1)).toBe(0);
  // 星星的起手和開始滑是兩個時間點
  expect(count('(120){4}1-5[4:1],', 1)).toBe(1);
  expect(count('(120){4}A1,B1,', 0.2)).toBe(0);
  expect(count('(120){4}A1,,B1,', 1)).toBe(0);
});

test('相隔 1 拍以內併成一次，超過就分開', () => {
  const sweeps = (text: string) => patternsOf(parseCharts(text)[0]).map(({ events }) => events);
  expect(sweeps('(160){16}1,2,3,4,,,5,6,7,8,')).toEqual([[0, 1, 2, 3, 4, 5, 6, 7]]);
  expect(sweeps('(160){16}1,2,3,4,,,,,5,6,7,8,')).toEqual([[0, 1, 2, 3], [4, 5, 6, 7]]);
});

test('測試譜：照時間排、範圍包住它的音、左右鏡像後一樣', () => {
  for (const { name, source } of corpusFiles()) {
    for (const chart of parseCharts(source)) {
      const found = patternsOf(chart);
      let last = 0;
      for (const { start, end, events } of found) {
        expect(start, name).toBeGreaterThanOrEqual(last);
        expect(end, name).toBeGreaterThanOrEqual(start);
        expect(new Set(events).size, name).toBe(events.length);
        last = start;
      }
      // 兩手一樣好的地方，鏡像後可能選另一手，大位移會不同
      const brief = (patterns: PatternHit[]) =>
        patterns
          .filter(({ rule }) => rule !== '大位移')
          .map(({ rule, start, events }) => `${rule} ${start} ${events.length}`)
          .sort();
      const mirrored = patternsOf(turned(chart, { rotate: 0, mirror: true }));
      expect(brief(mirrored), name).toEqual(brief(found));
    }
  }
});
