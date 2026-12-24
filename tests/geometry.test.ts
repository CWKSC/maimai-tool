import { describe, expect, test } from 'vitest';
import { positionXY, turnEvent, turnPosition, turnStep } from '../src/core/geometry.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import type { Turn } from '../src/core/types.ts';

const KEYS = [1, 2, 3, 4, 5, 6, 7, 8];
const POSITIONS = ['C', ...['', 'A', 'B', 'D', 'E'].flatMap((ring) => KEYS.map((n) => ring + n))];
const TURNS: Turn[] = [false, true].flatMap((mirror) =>
  KEYS.map((n) => ({ rotate: n - 1, mirror })),
);

const slide = (text: string) => parseCharts(`(120){4}${text}[4:1],E`)[0].events[1].path![0];
const turnText = (text: string, rotate: number, mirror: boolean) => {
  const { from, shape, via = '', to } = turnStep(slide(text), { rotate, mirror });
  return `${from}${shape}${via}${to}`;
};

test('位置的座標：右和上是正，按鍵圈半徑 1', () => {
  const [x1, y1] = positionXY('1');
  expect(x1).toBeCloseTo(0.3827);
  expect(y1).toBeCloseTo(0.9239);
  expect(positionXY('3')[1]).toBeCloseTo(-0.3827);
  expect(positionXY('D1')[0]).toBeCloseTo(0);
  expect(positionXY('D3')[0]).toBeCloseTo(0.85);
  expect(positionXY('C')).toEqual([0, 0]);
});

describe('轉動', () => {
  test('41 個位置 × 16 種轉動，名字和座標一致', () => {
    for (const turn of TURNS) {
      const angle = turn.rotate * (Math.PI / 4);
      for (const position of POSITIONS) {
        const [px, y] = positionXY(position);
        const x = turn.mirror ? -px : px;
        const [tx, ty] = positionXY(turnPosition(position, turn));
        expect(tx).toBeCloseTo(x * Math.cos(angle) + y * Math.sin(angle));
        expect(ty).toBeCloseTo(y * Math.cos(angle) - x * Math.sin(angle));
      }
    }
  });

  test.each([
    // > 是往右：從上半圈出發是順時針，轉到下半圈要寫成 <
    ['1>3', 2, false, '3<5'],
    ['1>3', 0, true, '8<6'],
    ['5>3', 0, true, '4<6'],
    ['5>3', 4, false, '1<7'],
    ['1p5', 3, false, '4p8'],
    ['1p5', 0, true, '8q4'],
    ['2qq6', 0, true, '7pp3'],
    ['1s5', 1, true, '1z5'],
    ['1V35', 0, true, '8V64'],
    ['1-4', 7, false, '8-3'],
    ['1w5', 0, true, '8w4'],
  ])('%s 轉 %i 格、鏡像 %s → %s', (text, rotate, mirror, expected) => {
    expect(turnText(text, rotate, mirror)).toBe(expected);
  });

  test('轉回來就是原本的音', () => {
    const text = '(120){4}1-4q7-2[1:2]/5>2[8:1]*<8[8:1],A3/D1h[4:1],2V46[4:1]/6s2[4:1],7w3[8:1],C,E';
    for (const event of parseCharts(text)[0].events) {
      for (const turn of TURNS) {
        const back = turn.mirror ? turn : { rotate: (8 - turn.rotate) % 8, mirror: false };
        expect(turnEvent(turnEvent(event, turn), back)).toEqual(event);
      }
    }
  });
});
