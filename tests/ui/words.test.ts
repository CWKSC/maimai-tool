import { describe, expect, test } from 'vitest';
import { turnPosition } from '../../src/core/geometry.ts';
import { parseCharts } from '../../src/core/simai/parse.ts';
import type { Section } from '../../src/core/types.ts';
import { clock, describeBar, describeTurn, listChanges, nameNote } from '../../src/ui/words.ts';

test('時間寫成分和秒', () => {
  expect([-1, 0, 59.99, 60, 725.2].map(clock)).toEqual(['0:00', '0:00', '0:59', '1:00', '12:05']);
});

test('第幾小節第幾拍，剛好在拍子上的算那一拍，換了 BPM 也對', () => {
  const [{ events, tempo }] = parseCharts('(177){4}1,1,1,1,1,1,(93)1,1,1,1,1,1,');
  expect(events.map(({ time }) => describeBar(tempo, time))).toEqual(
    events.map((_, i) => `第 ${Math.floor(i / 4) + 1} 小節第 ${(i % 4) + 1} 拍`),
  );
});

test('音的名稱', () => {
  const [{ events }] = parseCharts('(120){4}2,3h[4:1],4-8[4:1],B5,Ch[4:1],');
  expect(events.map(nameNote)).toEqual([
    '鍵 2 的單點',
    '鍵 3 的長壓',
    '鍵 4 的星星頭',
    '鍵 4 的星星',
    '感應區 B5 的觸碰',
    '感應區 C 的觸碰長壓',
  ]);
});

test('和前一段的差，照畫面上的整數算', () => {
  const sections = [10.4, 20.6, 20.5, 7].map((score) => ({ score }) as Section);
  expect(listChanges(sections)).toEqual(['', '+11', '±0', '−14']);
});

describe('怎麼轉', () => {
  const turns = [false, true].flatMap((mirror) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((rotate) => ({ rotate, mirror })),
  );
  test('16 種寫法都不同', () => {
    expect(new Set(turns.map(describeTurn)).size).toBe(16);
  });

  // 鍵 1 在右上，往下數到右下的 4，再從左下的 5 數回左上的 8
  test.each([
    ['方向相同', '1', '1'],
    ['順轉 1 格', '1', '2'],
    ['逆轉 1 格', '1', '8'],
    ['轉半圈', '1', '5'],
    ['左右鏡像', '1', '8'],
    ['上下鏡像', '1', '4'],
    ['鏡像再順轉 2 格', '1', '2'],
    ['鏡像再逆轉 1 格', '1', '7'],
  ])('%s：鍵 %s 到了 %s', (words, from, to) => {
    const turn = turns.find((turn) => describeTurn(turn) === words)!;
    expect(turnPosition(from, turn)).toBe(to);
  });
});
