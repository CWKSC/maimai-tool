import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../../scripts/corpus.ts';
import { analyzeCharts } from '../../src/core/analyze.ts';
import { type Point, positionXY, turnEvent } from '../../src/core/geometry.ts';
import { slideStrokes } from '../../src/core/slide-path.ts';
import { toSteps } from '../../src/core/steps.ts';
import { loopAt, playedTo, type Run, sectionAt, ticksBetween } from '../../src/ui/analysis/player/clock.ts';
import { cut, type Shown, showAt } from '../../src/ui/analysis/player/stage.ts';

const LEAD = 0.6;
const read = (text: string) => analyzeCharts(text)[0].events;
const charts = corpusFiles()
  .filter((_, i) => i % 15 === 0)
  .flatMap(({ source }) => analyzeCharts(source));

const near = (actual: Point, expected: Point) => {
  expect(actual[0]).toBeCloseTo(expected[0], 6);
  expect(actual[1]).toBeCloseTo(expected[1], 6);
};
/** 每 16 毫秒問一次，像播放時那樣 */
const collect = (times: number[], run: Run, until: number) => {
  const ticks: number[] = [];
  for (let i = 0; i * 0.016 < until; i++) {
    ticks.push(...ticksBetween(times, run, run.clock + i * 0.016, run.clock + (i + 1) * 0.016));
  }
  return ticks;
};

describe('播到第幾秒', () => {
  test('照速度走，還沒開始時停在起點', () => {
    const run = { clock: 10, time: 5, rate: 0.5 };
    expect([9, 10, 12].map((at) => playedTo(run, at))).toEqual([5, 5, 6]);
  });

  test('循環播到結尾就回開頭，多走的留著', () => {
    const run = { clock: 0, time: 3, rate: 1, loop: { start: 2, end: 4 } };
    expect([0.5, 1, 1.5, 3.25, 7.25].map((at) => playedTo(run, at))).toEqual([3.5, 2, 2.5, 2.25, 2.25]);
  });
});

describe('打擊音', () => {
  test('每一聲剛好一次，慢速時跟著拉開', () => {
    for (const { events } of charts) {
      const times = toSteps(events, ({ kind }) => kind !== 'slide').map(({ time }) => time);
      const some = times.filter((time) => time < 20);
      for (const rate of [0.25, 1]) {
        const ticks = collect(times, { clock: 7, time: 0, rate }, 20 / rate).slice(0, some.length);
        expect(ticks).toHaveLength(some.length);
        ticks.forEach((tick, i) => expect((tick - 7) * rate).toBeCloseTo(some[i], 6));
      }
    }
  });

  test('循環的每一圈都有全部的聲音，響的那一刻畫面也剛好播到那裡', () => {
    for (const { events, sections } of charts) {
      const times = toSteps(events, ({ kind }) => kind !== 'slide').map(({ time }) => time);
      const middle = sections[Math.floor(sections.length / 2)];
      const loop = loopAt(sections, middle.start);
      const inside = times.filter((time) => time >= loop.start && time < loop.end);
      const run = { clock: 0, time: loop.start, rate: 1, loop };
      const ticks = collect(times, run, (loop.end - loop.start) * 3 - 0.02);
      const heard = ticks.map((tick) => playedTo(run, tick + 1e-9));
      const late = inside.filter((time) => time < loop.end - 0.05);
      for (const time of late) {
        expect(heard.filter((other) => Math.abs(other - time) < 1e-6)).toHaveLength(3);
      }
      expect(ticks.length).toBeLessThanOrEqual(inside.length * 3);
    }
  });

  test('循環的是所在的那一段，段落開頭的音算在裡面', () => {
    for (const { sections } of charts) {
      sections.forEach(({ start, end }, i) => {
        expect(sectionAt(sections, start)).toBe(i);
        const loop = loopAt(sections, start);
        expect(loop.start).toBeLessThan(start);
        expect(Math.abs(loop.end - end)).toBeLessThan(0.5);
      });
    }
  });
});

describe('播放中的圓盤', () => {
  const only = (shown: Shown[], kind: Shown['kind']) => shown.find((other) => other.kind === kind) as never;

  test('單點從裡面往外飛，按的那一刻剛好在外圈', () => {
    const events = read('(120){4},3,');
    const [{ time }] = events;
    expect(showAt(events, time - LEAD - 0.01, LEAD)).toEqual([]);
    const reach = [LEAD * 0.9, LEAD / 2, LEAD / 4, 0].map((before) => {
      const { at } = only(showAt(events, time - before, LEAD), 'key') as { at: Point };
      return Math.hypot(...at);
    });
    expect(reach).toEqual([...reach].sort((a, b) => a - b));
    near((only(showAt(events, time, LEAD), 'key') as { at: Point }).at, positionXY('3'));
    expect(showAt(events, time + 0.2, LEAD)).toEqual([]);
  });

  test('長壓壓著時頭停在外圈，放開時尾巴也到了', () => {
    const events = read('(120){4},3h[1:1],');
    const { time, end } = events[0];
    const middle = only(showAt(events, (time + end!) / 2, LEAD), 'key') as { at: Point; tail: Point };
    near(middle.at, positionXY('3'));
    expect(Math.hypot(...middle.tail)).toBeLessThan(0.5);
    near((only(showAt(events, end!, LEAD), 'key') as { tail: Point }).tail, positionXY('3'));
  });

  test('觸碰的外框在按的那一刻合起來，觸碰長壓放開時剛好壓完', () => {
    const events = read('(120){4},Ch[2:1],');
    const { time, end } = events[0];
    const at = (moment: number) => only(showAt(events, moment, LEAD), 'touch') as { gap: number; left: number };
    expect(at(time - LEAD / 2).gap).toBeCloseTo(0.5);
    expect(at(time)).toMatchObject({ gap: 0, left: 1 });
    expect(at((time + end!) / 2).left).toBeCloseTo(0.5);
    expect(at(end!).left).toBe(0);
  });

  test('星星等待時停在起點，之後往前走，滑完剛好在終點', () => {
    for (const { events } of charts) {
      for (const event of events.filter(({ kind }) => kind === 'slide').slice(0, 60)) {
        const at = (time: number) => showAt([event], time, LEAD)[0] as Extract<Shown, { kind: 'slide' }>;
        const strokes = slideStrokes(event.path!);
        at(event.slideStart!).strokes.forEach(({ star }, i) => near(star, strokes[i][0]));
        at(event.end!).strokes.forEach(({ star }, i) => near(star, strokes[i].at(-1)!));
      }
    }
  });

  test('走一半剛好剩一半長', () => {
    const { rest, star } = cut([[0, 0], [1, 0], [1, 3]], 0.5);
    expect(star).toEqual([1, 1]);
    expect(rest).toEqual([[1, 1], [1, 3]]);
  });

  test('左右鏡像的譜，畫出來也左右相反', () => {
    const points = (shown: Shown[]) =>
      shown.flatMap((mark) => (mark.kind === 'slide' ? mark.strokes.slice(0, 1).map(({ star }) => star) : [mark.at]));
    for (const { events } of charts) {
      const flipped = events.map((event) => turnEvent(event, { rotate: 0, mirror: true }));
      for (const { time } of events.filter((_, i) => i % 97 === 0)) {
        const expected = points(showAt(events, time, LEAD));
        points(showAt(flipped, time, LEAD)).forEach(([x, y], i) => near([-x, y], expected[i]));
      }
    }
  });
});
