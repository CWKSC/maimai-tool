import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../../scripts/corpus.ts';
import { analyzeCharts } from '../../src/core/analyze.ts';
import type { AnalysisResult, Hand } from '../../src/core/types.ts';
import { arrange, chooseHand, NOT_FIXED, releaseHand } from '../../src/ui/hands.ts';

const swap = (hand: Hand): Hand => (hand === 'L' ? 'R' : 'L');
const handsOf = (chart: AnalysisResult, fixed = NOT_FIXED) =>
  arrange(chart, fixed).map(({ hand }) => hand);

describe('改手', () => {
  test('選了哪隻手就是哪隻手；選回來、還原，都和沒改過一樣', () => {
    for (const { source } of corpusFiles().slice(0, 8)) {
      const [chart] = analyzeCharts(source);
      const advised = handsOf(chart);
      for (let i = 5; i < advised.length; i += 151) {
        // 順便按到的觸碰，畫面上改的是它跟著的星星
        const event = chart.hands[i].ride ?? i;
        const fixed = chooseHand(chart, NOT_FIXED, event, swap(advised[event]));
        const changed = handsOf(chart, fixed);
        expect(changed[event]).toBe(swap(advised[event]));
        expect(changed[i]).toBe(swap(advised[i]));
        expect(chooseHand(chart, fixed, event, advised[event]).size).toBe(0);
        expect(handsOf(chart, releaseHand(fixed, event))).toEqual(advised);
      }
    }
  });

  test('旁邊的音因為改手跟著換了，也可以再換回來', () => {
    const [{ source }] = corpusFiles();
    const [chart] = analyzeCharts(source);
    const advised = handsOf(chart);
    let tried = 0;
    for (let i = 0; i < advised.length; i += 37) {
      if (chart.hands[i].ride !== undefined) continue;
      const fixed = chooseHand(chart, NOT_FIXED, i, swap(advised[i]));
      const changed = handsOf(chart, fixed);
      const other = changed.findIndex((hand, j) => {
        return j !== i && hand !== advised[j] && chart.hands[j].ride === undefined;
      });
      if (other < 0) continue;
      const both = chooseHand(chart, fixed, other, advised[other]);
      expect([handsOf(chart, both)[i], handsOf(chart, both)[other]]).toEqual([
        swap(advised[i]),
        advised[other],
      ]);
      tried++;
    }
    expect(tried).toBeGreaterThan(5);
  });
});
