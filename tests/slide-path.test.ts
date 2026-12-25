import { describe, expect, test } from 'vitest';
import { distance, type Point, positionXY, turnStep } from '../src/core/geometry.ts';
import { slideStrokes } from '../src/core/slide-path.ts';
import type { PathStep, SlideShape } from '../src/core/types.ts';

const length = (stroke: Point[]) =>
  stroke.slice(1).reduce((sum, point, i) => sum + distance(stroke[i], point), 0);
/** 外圈 45 度是 8 格 */
const arrows = (path: PathStep[]) => length(slideStrokes(path)[0]) / (Math.PI / 32);

// 從 1 出發，到 1–8 的箭頭數，null 是沒有這種星星。
// 出自 simai-radar（MIT）記錄的 MajdataPlay 數值：https://github.com/SniperPigeon/simai-radar
const ARROWS: [SlideShape, (number | null)[]][] = [
  ['-', [null, null, 14, 19, 20, 19, 14, null]],
  ['>', [64, 8, 16, 24, 32, 40, 48, 56]],
  ['<', [64, 56, 48, 40, 32, 24, 16, 8]],
  ['^', [null, 8, 16, 24, null, 24, 16, 8]],
  ['v', [21, 20, 20, 20, null, 20, 20, 20]],
  ['p', [34, 31, 28, 25, 22, 43, 41, 37]],
  ['q', [34, 37, 41, 43, 22, 25, 28, 31]],
  ['pp', [36, 29, 23, 50, 50, 49, 47, 42]],
  ['qq', [36, 42, 47, 49, 50, 50, 23, 29]],
  ['s', [null, null, null, null, 31, null, null, null]],
  ['z', [null, null, null, null, 31, null, null, null]],
];

describe('軌道長度和播放器的箭頭數差不到 1 格', () => {
  test.each(ARROWS)('%s', (shape, counts) => {
    counts.forEach((count, i) => {
      if (count === null) return;
      expect(Math.abs(arrows([{ shape, from: 1, to: i + 1 }]) - count)).toBeLessThan(1);
    });
  });

  test('V', () => {
    for (const [to, count] of [[2, 33], [3, 35], [4, 33], [5, 29]]) {
      const path: PathStep[] = [{ shape: 'V', from: 1, via: 7, to }];
      expect(Math.abs(arrows(path) - count)).toBeLessThan(1);
    }
  });
});

test('沒有重複的點', () => {
  for (const [shape, counts] of ARROWS) {
    counts.forEach((count, i) => {
      if (count === null) return;
      const [stroke] = slideStrokes([{ shape, from: 1, to: i + 1 }]);
      stroke.slice(1).forEach((point, k) => expect(distance(point, stroke[k])).toBeGreaterThan(0.01));
    });
  }
});

test('頭尾接在鍵上，連結的星星一筆畫完', () => {
  const [stroke, ...others] = slideStrokes([
    { shape: '-', from: 1, to: 4 },
    { shape: 'q', from: 4, to: 7 },
    { shape: 'pp', from: 7, to: 2 },
  ]);
  expect(others).toEqual([]);
  expect(stroke[0]).toEqual(positionXY('1'));
  expect(stroke.at(-1)).toEqual(positionXY('2'));
  for (const key of ['4', '7']) expect(stroke).toContainEqual(positionXY(key));
});

test('p 往左轉、q 往右轉，pp 從右邊繞、qq 從左邊繞', () => {
  // 從 8 或 1 往下走，看最左和最右到哪裡
  const side = (shape: SlideShape, from: number, to: number) => {
    const xs = slideStrokes([{ shape, from, to }])[0].slice(1, -1).map(([x]) => x);
    return Math.max(...xs) > -Math.min(...xs) ? '右' : '左';
  };
  expect(side('p', 1, 5)).toBe('左');
  expect(side('q', 8, 4)).toBe('右');
  expect(side('pp', 1, 1)).toBe('右');
  expect(side('qq', 8, 8)).toBe('左');
});

test('扇形有三筆，到終點和它的兩邊', () => {
  const ends = slideStrokes([{ shape: 'w', from: 1, to: 5 }]).map((stroke) => stroke.at(-1)!);
  for (const [i, key] of ['5', '4', '6'].entries()) {
    expect(distance(ends[i], positionXY(key))).toBeCloseTo(0);
  }
});

test('先轉動再畫，等於先畫再轉動', () => {
  const steps: PathStep[] = (['>', '<', '^', 'v', 'p', 'q', 'pp', 'qq', 's', 'z'] as const).map(
    (shape) => ({ shape, from: 2, to: shape === 's' || shape === 'z' ? 6 : 5 }),
  );
  for (const step of [...steps, { shape: 'V', from: 2, via: 8, to: 5 } as const]) {
    for (let rotate = 0; rotate < 8; rotate++) {
      for (const mirror of [false, true]) {
        const angle = rotate * (Math.PI / 4);
        const expected = slideStrokes([step])[0].map(([px, y]): Point => {
          const x = mirror ? -px : px;
          return [x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle)];
        });
        const actual = slideStrokes([turnStep(step, { rotate, mirror })])[0];
        expect(actual.length).toBe(expected.length);
        expect(Math.max(...actual.map((point, i) => distance(point, expected[i])))).toBeLessThan(1e-9);
      }
    }
  }
});
