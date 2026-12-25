import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../scripts/corpus.ts';
import { turnEvent } from '../src/core/geometry.ts';
import { findCommonMotifs, findMotifs } from '../src/core/patterns/motifs.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import { toSteps } from '../src/core/steps.ts';
import type { Chart, NoteEvent, Turn } from '../src/core/types.ts';

const read = (text: string) => parseCharts(text)[0];
const TURNS: Turn[] = [false, true].flatMap((mirror) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((rotate) => ({ rotate, mirror })),
);

/** 把音轉過、往後移幾拍 */
const moved = ({ events, tempo }: Chart, turn: Turn, beats: number): NoteEvent[] => {
  const seconds = (beats * 60) / tempo[0].bpm;
  const later = (time?: number) => (time === undefined ? undefined : time + seconds);
  return events.map((event) => ({
    ...turnEvent(event, turn),
    time: event.time + seconds,
    beat: event.beat + beats,
    slideStart: later(event.slideStart),
    end: later(event.end),
  }));
};

/** 一步的音，不管 break、EX 和長度 */
const brief = (events: NoteEvent[]) =>
  events.map(({ position, kind, path }) => JSON.stringify([position, kind, path])).sort();

// 有單點、長壓、雙押、觸碰和每種要換方向的星星，怎麼轉都不會和自己一樣
const PHRASE = '(120){8}1,2h[8:1],4/7,B3,1>4[8:1],5<8[8:1],2p6[8:1],7qq3[8:1],3s7[8:1],6V84[8:1],C,8,';

describe('一張譜裡的重複', () => {
  const phrase = read(PHRASE);

  test.each(TURNS)('找得出轉 $rotate 格、鏡像 $mirror 的同一段', (turn) => {
    const events = [...phrase.events, ...moved(phrase, turn, 8)];
    expect(findMotifs({ ...phrase, events })).toEqual([
      { size: 12, places: [
        { start: 0, end: 2.75, rotate: 0, mirror: false },
        { start: 4, end: 6.75, ...turn },
      ] },
    ]);
  });

  test('節奏不同、少一個音都不算', () => {
    const motifs = (text: string) => findMotifs(read(text)).map(({ size }) => size);
    expect(motifs('(120){8}1,2,4,7,3,5,,,1,2,4,7,3,5,')).toEqual([6]);
    expect(motifs('(120){8}1,2,4,7,3,5,,,{16}1,2,4,7,3,5,')).toEqual([]);
    expect(motifs('(120){8}1,2,4,7,3,5,,,1,2,4/8,7,3,5,')).toEqual([]);
  });

  test('太短的、一直按同一個鍵的不算', () => {
    expect(findMotifs(read('(120){8}1,2,4,7,3,,,,1,2,4,7,3,'))).toEqual([]);
    expect(findMotifs(read('(120){8}1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,'))).toEqual([]);
  });

  test('從長的開始挑，挑過的音不再算', () => {
    const long = '1,2,4,7,3,5,8,6,';
    const found = findMotifs(read(`(120){8}${long},,${long},,1,2,4,7,3,5,`));
    expect(found.map(({ size, places }) => [size, places.length])).toEqual([[8, 2]]);
  });
});

test('幾張譜的共通配置：至少要在兩張裡', () => {
  const a = read('(120){8}1,2,4,7,3,5,8,6,,,1,2,4,7,3,5,8,6,');
  const b = read('(180){8}5,,8,7,5,2,6,4,1,3,');
  const c = read('(120){8}1,1,2,2,3,3,4,4,5,5,');
  // b 後面的 8 個音是 a 的左右鏡像，速度不同也算
  expect(findCommonMotifs([a, b, c])).toMatchObject([
    { size: 8, places: [
      { chart: 0, start: 0, rotate: 0, mirror: false },
      { chart: 0, start: 2.5, rotate: 0, mirror: false },
      { chart: 1, rotate: 0, mirror: true },
    ] },
  ]);
  expect(findCommonMotifs([a, c])).toEqual([]);
});

describe('測試譜', () => {
  const charts = corpusFiles().flatMap(({ name, source }) =>
    parseCharts(source).map((chart) => ({ name, chart, steps: toSteps(chart.events) })),
  );

  test('每一處都和第一處轉過後的音相同，而且不重疊', () => {
    for (const { name, chart, steps } of charts) {
      const used = new Set<number>();
      for (const { size, places } of findMotifs(chart)) {
        const parts = places.map(({ start, end, ...turn }) => {
          const from = steps.findIndex(({ time }) => time === start);
          expect(steps[from + size - 1].time, name).toBe(end);
          return { from, turn };
        });
        for (const { from, turn } of parts) {
          for (let i = 0; i < size; i++) {
            const [first, step] = [steps[parts[0].from + i], steps[from + i]];
            const expected = first.events.map((k) => turnEvent(chart.events[k], turn));
            expect(brief(step.events.map((k) => chart.events[k])), name).toEqual(brief(expected));
            const beats = step.beat - steps[from].beat - first.beat + steps[parts[0].from].beat;
            expect(Math.abs(beats), name).toBeLessThan(1);
            expect(used.has(from + i), name).toBe(false);
            used.add(from + i);
          }
        }
      }
    }
  });

  test('最長的重複沒有漏掉：和逐對比對相同', () => {
    for (const { name, chart, steps } of charts.filter((_, i) => i % 12 === 0)) {
      const write = (turn: Turn) =>
        steps.map(({ events }) => brief(events.map((i) => turnEvent(chart.events[i], turn))).join());
      const plain = write(TURNS[0]);
      const gaps = steps.map(({ beat }, i) => Math.round((beat - (steps[i - 1]?.beat ?? 0)) * 48));
      let longest = 0;
      for (const turned of TURNS.map(write)) {
        for (let i = 0; i < steps.length; i++) {
          for (let j = i + 1; j < steps.length; j++) {
            let size = 0;
            const most = Math.min(64, j - i, steps.length - j);
            while (
              size < most &&
              turned[i + size] === plain[j + size] &&
              (size === 0 || gaps[i + size] === gaps[j + size])
            ) {
              size++;
            }
            const isMoving = new Set(plain.slice(j, j + size)).size > 1;
            if (isMoving) longest = Math.max(longest, size);
          }
        }
      }
      const found = findMotifs(chart).map(({ size }) => size);
      expect(Math.max(0, ...found), name).toBe(longest >= 6 ? longest : 0);
    }
  });
});
