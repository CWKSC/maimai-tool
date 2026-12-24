import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { corpusFiles } from '../scripts/corpus.ts';
import { parseCharts } from '../src/core/simai/parse.ts';

const files = corpusFiles().map(({ name, file }) => ({ name, source: readFileSync(file, 'utf8') }));
const charts = files.flatMap(({ name, source }) =>
  parseCharts(source).map((chart) => ({ ...chart, name, source })),
);

test('90 個譜檔、101 張譜都讀得到', () => {
  expect(files.length).toBe(90);
  expect(charts.length).toBe(101);
  expect(charts.filter((chart) => !chart.title)).toEqual([]);
});

test('看不懂的只有譜裡的筆誤', () => {
  const found = charts.flatMap(({ name, diagnostics }) => diagnostics.map((d) => [name, d.text]));
  expect(found).toEqual([
    ['fluffy-flash', '1'],
    ['guitar-to-kodoku-to-aoihoshi', '76{24}2b'],
    ['human-mania', '3h[4:1]'],
    ['idol', '1'],
    ['marbleblue', 'b'],
    ['tenkucafeteria-re-arranged', '45'],
    ['third-time-unlucky', '87'],
    ['third-time-unlucky', '12'],
    ['tondemo-wonders', '1'],
  ]);
});

test('照時間排，每個音和診斷都指得回原文', () => {
  for (const { source, events, diagnostics } of charts) {
    let last = 0;
    for (const { time, at, kind, position, path } of events) {
      expect(time).toBeGreaterThanOrEqual(last);
      last = time;
      expect(source.startsWith(kind === 'slide' ? path![0].shape : position, at)).toBe(true);
    }
    for (const { at, text } of diagnostics) expect(source.startsWith(text, at)).toBe(true);
  }
});
