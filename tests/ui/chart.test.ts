import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../../scripts/corpus.ts';
import { analyzeCharts } from '../../src/core/analyze.ts';
import { turnPosition, turnStep } from '../../src/core/geometry.ts';
import { actionsOf } from '../../src/core/hands/actions.ts';
import { timeAt } from '../../src/core/tempo.ts';
import type { AnalysisResult } from '../../src/core/types.ts';
import { readBeat } from '../../src/ui/analysis/beat.ts';
import { eventsOf, isSamePick, placesOf } from '../../src/ui/analysis/picked.ts';
import { toTags } from '../../src/ui/analysis/Unrolled.tsx';
import { HEAD, lineAt, scrollFor } from '../../src/ui/analysis/usePane.ts';
import { laneOf, movesOf, RECENT, routesOf } from '../../src/ui/notes/lanes.ts';

const FLIP = { rotate: 0, mirror: true };
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8];
const read = (text: string) => analyzeCharts(text)[0];
const charts = corpusFiles()
  .filter((_, i) => i % 9 === 0)
  .flatMap(({ source }) => analyzeCharts(source));

describe('展開圖的座標', () => {
  test('八個鍵由左到右是 5 6 7 8 1 2 3 4，感應區跟著同號的鍵', () => {
    expect([5, 6, 7, 8, 1, 2, 3, 4].map((key) => laneOf(String(key), 'L'))).toEqual([
      0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5,
    ]);
    expect([laneOf('A3', 'L'), laneOf('B3', 'R'), laneOf('C', 'L')]).toEqual([6.5, 6.5, 4]);
    // D、E 在兩個鍵中間；5 號的在正下方，左右兩邊都是
    expect([laneOf('D1', 'L'), laneOf('E3', 'R')]).toEqual([4, 6]);
    expect([laneOf('D5', 'L'), laneOf('D5', 'R')]).toEqual([0, 8]);
  });

  test('左右鏡像、換另一隻手，畫出來也剛好左右相反', () => {
    const positions = ['C', ...['', 'A', 'B', 'D', 'E'].flatMap((ring) => KEYS.map((key) => ring + key))];
    for (const position of positions) {
      expect(laneOf(turnPosition(position, FLIP), 'R')).toBe(8 - laneOf(position, 'L'));
    }
    for (const { path } of charts.flatMap(({ events }) => events)) {
      if (!path) continue;
      const flipped = routesOf(path.map((step) => turnStep(step, FLIP)));
      const expected = routesOf(path).map((route) => route.map(([lane, share]) => [8 - lane, share]));
      const [main, ...sides] = expected;
      expect(flipped).toEqual([main, ...sides.reverse()]);
    }
  });

  test('沿外圈滑的往正確的方向走，會走到框外面', () => {
    const lanes = (slide: string) => {
      const [route] = routesOf(read(`(120){4}${slide}[4:1],`).events.at(-1)!.path!);
      return route.map(([lane]) => lane);
    };
    expect(lanes('1-5')).toEqual([4.5, 0.5]);
    // 起點在下半部的話，< 是順時針、> 是逆時針
    expect(lanes('3<5')).toEqual([6.5, 8.5]);
    expect(lanes('3>5')).toEqual([6.5, 0.5]);
    // 前一筆已經滑過正下方的，後面接著走，不會跳回去
    expect(lanes('3<5-7')).toEqual([6.5, 8.5, 10.5]);
  });

  test('移動的線接的是同一隻手，不會往回走，也不會隔太久', () => {
    for (const { events, hands } of charts) {
      const moves = movesOf(events, hands, actionsOf(events, hands));
      expect(moves.length).toBeGreaterThan(events.length / 4);
      for (const { event, hand, from, to } of moves) {
        expect(hand).toBe(hands[event].hand);
        expect(to[1]).toBeGreaterThan(from[1]);
        expect(to[1] - from[1]).toBeLessThanOrEqual(RECENT);
      }
    }
  });
});

describe('圓盤上的一拍', () => {
  const beatOf = (chart: AnalysisResult, i: number, selected?: number) => {
    const { events, hands, tempo } = chart;
    const [from, to] = [timeAt(tempo, i), timeAt(tempo, i + 1)];
    return readBeat(events, hands, actionsOf(events, hands), from, to, selected);
  };

  test('每個音剛好出現在一拍裡，位置和手都對', () => {
    for (const chart of charts.slice(0, 4)) {
      const { events, hands } = chart;
      const last = Math.ceil(events.at(-1)!.beat) + 1;
      const shown = Array.from({ length: last }, (_, i) => beatOf(chart, i).dots).flat();
      const expected = new Set(
        events.flatMap(({ kind, position, beat }, i) => {
          return kind === 'slide' ? [] : [`${Math.floor(beat + 1e-4)} ${position} ${hands[i].hand}`];
        }),
      );
      expect(shown).toHaveLength(expected.size);
      for (const { event, position, hand, numbers } of shown) {
        expect([events[event].position, hands[event].hand]).toEqual([position, hand]);
        expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      }
    }
  });

  test('照先後編號，同時的同號；同一個位置兩手都按，要左右錯開', () => {
    const { dots } = beatOf(read('(120){16}8/1,2,3,4,'), 0);
    expect(dots.map(({ position, numbers }) => [position, numbers])).toEqual([
      ['8', [1]],
      ['1', [1]],
      ['2', [2]],
      ['3', [3]],
      ['4', [4]],
    ]);
    const jack = beatOf(read('(200){16}1,1,1,1,'), 0, 2).dots;
    expect(jack.map(({ numbers, isShared, isSelected }) => [numbers, isShared, isSelected])).toEqual([
      [[1, 3], true, true],
      [[2, 4], true, false],
    ]);
  });

  test('箭頭從同一隻手的上一個位置來，隔太久的不算', () => {
    const { arrows } = beatOf(read('(120){8}1,,3,,'), 1);
    expect(arrows).toHaveLength(1);
    expect(beatOf(read('(120){4}1,,,,3,'), 4).arrows).toEqual([]);
  });
});

describe('標出一種配置', () => {
  const [chart] = charts;
  const [{ rule }] = chart.patterns;

  test('具名的配置：每一次、每個音', () => {
    const hits = chart.patterns.filter((hit) => hit.rule === rule);
    expect(placesOf(chart, { rule })).toEqual(hits);
    expect([...eventsOf(chart, { rule })].sort()).toEqual(
      [...new Set(hits.flatMap(({ events }) => events))].sort(),
    );
  });

  test('重複的配置：每一處都有那麼多步', () => {
    chart.motifs.forEach(({ size, places }, motif) => {
      const events = [...eventsOf(chart, { motif })].map((i) => chart.events[i].time);
      for (const { start, end } of places) {
        const inside = events.filter((time) => time > start - 0.002 && time < end + 0.002);
        const steps = inside.filter((time, i) => i === 0 || time - inside[i - 1] > 0.004);
        expect(steps).toHaveLength(size);
      }
    });
  });

  test('再點一次認得出是同一種', () => {
    expect(isSamePick({ motif: 1 }, { motif: 1 })).toBe(true);
    expect(isSamePick({ motif: 1 }, { motif: 2 })).toBe(false);
    expect(isSamePick(undefined, { rule })).toBe(false);
  });
});

test('右邊的配置名稱最多兩排，同一排的不會疊在一起', () => {
  const scale = 156;
  for (const { patterns } of charts) {
    const tags = toTags(patterns, scale);
    const columns = [0, 1].map((column) => tags.filter((tag) => tag.column === column));
    expect(columns.flat()).toHaveLength(tags.length);
    for (const column of columns) {
      column.slice(1).forEach(({ start }, i) => {
        // 名稱有 17 px 高
        expect(start * scale).toBeGreaterThanOrEqual(column[i].start * scale + 17);
        expect(start).toBeGreaterThan(column[i].end);
      });
    }
  }
});

describe('展開圖捲到哪裡', () => {
  const height = 500;
  test('捲到某個時間，「現在」就是那個時間', () => {
    for (const y of [0, 1, 60, 125, 126, 127, 400, 9999]) {
      expect(lineAt(scrollFor(y, height), height)).toBeCloseTo(y, 6);
    }
  });

  test('最開頭是第 0 秒，一直往下捲就一直往後，之後固定在三成的地方', () => {
    expect(lineAt(0, height)).toBe(0);
    const lines = Array.from({ length: 400 }, (_, scroll) => lineAt(scroll, height));
    lines.slice(1).forEach((line, i) => expect(line).toBeGreaterThan(lines[i]));
    expect(lines[399]).toBe(399 - HEAD + 0.3 * height);
  });
});
