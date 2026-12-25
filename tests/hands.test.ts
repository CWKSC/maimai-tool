import { describe, expect, test } from 'vitest';
import { turnEvent } from '../src/core/geometry.ts';
import { type Action, toActions } from '../src/core/hands/actions.ts';
import { assignHands } from '../src/core/hands/assign.ts';
import { stepCost } from '../src/core/hands/cost.ts';
import { findRides } from '../src/core/hands/rides.ts';
import { solve } from '../src/core/hands/solve.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import type { Hand, NoteEvent, Turn } from '../src/core/types.ts';
import { corpusFiles } from '../scripts/corpus.ts';
import { HAND_PHRASES } from './phrases/hands.ts';

const eventsOf = (chart: string) => parseCharts(chart)[0].events;
const swap = (hand: Hand): Hand => (hand === 'L' ? 'R' : 'L');
const turned = (events: NoteEvent[], turn: Turn) => events.map((event) => turnEvent(event, turn));

/** 照指定的手從頭做一次，總共多少成本 */
function totalCost(actions: Action[], hands: Hand[]): number {
  const last: Partial<Record<Hand, Action>> = {};
  let total = 0;
  hands.forEach((hand, i) => {
    total += stepCost(actions[i], hand, last[hand], last[swap(hand)]);
    last[hand] = actions[i];
  });
  return total;
}

describe('短句', () => {
  // 左右鏡像和轉 180 度會左右相反；兩個都做等於上下翻，左右不變
  const turns: [string, Turn, boolean][] = [
    ['原樣', { rotate: 0, mirror: false }, false],
    ['左右鏡像', { rotate: 0, mirror: true }, true],
    ['轉 180 度', { rotate: 4, mirror: false }, true],
    ['上下翻', { rotate: 4, mirror: true }, false],
  ];
  describe.each(HAND_PHRASES)('%s', (_, chart, expected) => {
    test.each(turns)('%s', (_, turn, swapped) => {
      const hints = assignHands(turned(eventsOf(chart), turn));
      const hands = hints.map(({ hand }) => (swapped ? swap(hand) : hand)).join('');
      expect(hands).toBe(expected.replaceAll(' ', ''));
      expect(hints.filter(({ impossible }) => impossible)).toEqual([]);
    });
  });

  test('快的縱連兩手輪流', () => {
    const hands = assignHands(eventsOf('(200){16}1,1,1,1,1,1,1,1,')).map(({ hand }) => hand);
    hands.slice(1).forEach((hand, i) => expect(hand).toBe(swap(hands[i])));
  });
});

describe('標記', () => {
  test('交叉：手越過另一手', () => {
    // 左手壓著 8，右手去按
    const crossing = (chart: string) =>
      assignHands(eventsOf(chart), new Map([[0, 'L'], [1, 'R']]))[1].crossing;
    expect(crossing('(120){4}8h[1:1],7,')).toBe(true);
    expect(crossing('(120){4}8h[1:1],1,')).toBe(false);
    expect(crossing('(120){4}8h[4:1],,,7,')).toBe(false);
  });

  test('做不到：三個遠的同時按、兩手都壓著還有別的', () => {
    const impossible = (chart: string) =>
      assignHands(eventsOf(chart)).filter((hint) => hint.impossible).length;
    expect(impossible('(120){4}1/4/7,')).toBe(1);
    expect(impossible('(120){4}2h[1:1]/7h[1:1],,4,')).toBe(1);
    expect(impossible('(120){4}2h[4:1]/7h[4:1],,4,')).toBe(0);
  });

  test('信心：對稱的雙押很確定，正中間的觸碰兩手都可以', () => {
    const [right, left] = assignHands(eventsOf('(120){4}2/7,'));
    expect(Math.min(right.margin, left.margin)).toBeGreaterThan(1);
    expect(assignHands(eventsOf('(120){4}C,'))[0].margin).toBe(0);
  });
});

describe('滑星星時順便按到的觸碰', () => {
  /** 每個觸碰跟著第幾個音 */
  const rides = (chart: string) =>
    assignHands(eventsOf(chart)).flatMap(({ ride }, i, hints) =>
      eventsOf(chart)[i].kind === 'touch' ? [ride === undefined ? '不算' : hints[ride].hand] : [],
    );

  test('在軌道上、時間也對得上才算', () => {
    // 1 滑到 5，開始滑是 0.5 秒，滑 1 秒，1 秒時在中心
    expect(rides('(120){4}1-5[2:1],,C,')).toEqual(['R']);
    expect(rides('(120){4}1-5[2:1],,E7,')).toEqual(['不算']);
    expect(rides('(120){4}1-5[2:1],B5,')).toEqual(['不算']);
    expect(rides('(120){4}1-5[2:1],,,B1,')).toEqual(['不算']);
  });

  test('繞遠路的照實際的軌道', () => {
    // pp 從 1 穿過中心，從右邊繞回來
    expect(rides('(120){4}1pp1[1:1],,,E4,')).toEqual(['R']);
    expect(rides('(120){4}1pp1[1:1],,,E6,')).toEqual(['不算']);
  });

  test('扇形的三筆都算', () => {
    expect(rides('(120){4}1w5[4:1],,A4/A5/A6,')).toEqual(['R', 'R', 'R']);
  });
});

describe('指定手', () => {
  test('照指定的手，其他的跟著重排', () => {
    // 快的縱連一定要輪流，所以改了第一個，後面全部要跟著換
    const events = eventsOf('(200){16}1,1,1,1,1,1,');
    const free = assignHands(events).map(({ hand }) => hand);
    const hints = assignHands(events, new Map([[0, swap(free[0])]]));
    expect(hints[0].margin).toBe(Infinity);
    expect(hints.map(({ hand }) => hand)).toEqual(free.map(swap));
  });

  test('觸碰跟著星星換手', () => {
    const events = eventsOf('(120){4}1-5[2:1],,C,');
    const hints = assignHands(events, new Map([[1, 'L']]));
    expect(hints[2]).toMatchObject({ hand: 'L', ride: 1 });
  });
});

describe('測試譜', () => {
  const charts = corpusFiles().flatMap(({ name, source }) =>
    parseCharts(source).map(({ events, difficulty }) => ({ name: `${name} ${difficulty}`, events })),
  );
  const actionsOf = (events: NoteEvent[]) => toActions(events, findRides(events));

  test('成本最低、信心也對：和把所有分法試一遍比', () => {
    for (const { name, events } of charts) {
      const all = actionsOf(events);
      const actions = all.slice(all.length >> 1).slice(0, 10);
      const best = actions.map(() => ({ L: Infinity, R: Infinity }));
      let lowest = Infinity;
      for (let bits = 0; bits < 2 ** actions.length; bits++) {
        const hands = actions.map((_, i): Hand => ((bits >> i) & 1 ? 'L' : 'R'));
        const total = totalCost(actions, hands);
        lowest = Math.min(lowest, total);
        hands.forEach((hand, i) => (best[i][hand] = Math.min(best[i][hand], total)));
      }
      const choices = solve(actions);
      expect(totalCost(actions, choices.map(({ hand }) => hand)), name).toBeCloseTo(lowest, 6);
      choices.forEach(({ margin }, i) => {
        expect(margin, name).toBeCloseTo(Math.abs(best[i].L - best[i].R), 6);
      });
    }
  });

  test('左右鏡像後成本和信心相同，手相反', () => {
    for (const { name, events } of charts) {
      const actions = actionsOf(events);
      const mirrored = actionsOf(turned(events, { rotate: 0, mirror: true }));
      const before = solve(actions);
      const after = solve(mirrored);
      const cost = totalCost(actions, before.map(({ hand }) => hand));
      expect(totalCost(mirrored, after.map(({ hand }) => hand)), name).toBeCloseTo(cost, 6);
      // 同時的音鏡像後順序可能不同，照 event 對
      const byEvent = new Map(mirrored.map(({ event }, i) => [event, after[i]]));
      actions.forEach(({ event }, i) => {
        const { hand, margin } = byEvent.get(event)!;
        expect(Math.abs(margin - before[i].margin), name).toBeLessThan(1e-6);
        if (margin > 1e-6) expect(hand, name).toBe(swap(before[i].hand));
      });
    }
  });

  test('做不到的動作在 0.2% 以內', () => {
    const hints = charts.flatMap(({ events }) => assignHands(events));
    const impossible = hints.filter((hint) => hint.impossible).length;
    expect(impossible / hints.length).toBeLessThan(0.002);
  });
});
