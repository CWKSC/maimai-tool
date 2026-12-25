import { describe, expect, test } from 'vitest';
import type { LibraryEntry } from '../../src/core/types.ts';
import {
  COLUMNS,
  type Column,
  findEntries,
  HARDEST_FIRST,
  levelsOf,
  reorder,
} from '../../src/ui/library/list.ts';

const ALL = { title: '', level: '' };
const entries = (
  [
    ['ＡＢＣ', 'std', 'MASTER', '13', 900, 50, 80],
    ['abc', 'dx', 'BASIC', '5', 200, 5, 9],
    ['いろは', 'dx', 'Re:MASTER', '13+', 1100, 70, 85],
    ['カタカナ', 'std', 'EXPERT', '10', 500, 70, 75],
  ] as const
).map(([title, type, difficulty, level, notes, total, peak]) => {
  return { title, type, difficulty, level, notes, score: { total, peak } } as LibraryEntry;
});
const titles = (found: LibraryEntry[]) => found.map(({ title }) => title);

test('一開始總分由高到低，同分照曲名', () => {
  expect(titles(findEntries(entries, ALL, HARDEST_FIRST))).toEqual(['いろは', 'カタカナ', 'ＡＢＣ', 'abc']);
});

describe('排序', () => {
  test.each(Object.keys(COLUMNS) as Column[])('%s：再點一次就反過來', (column) => {
    const order = column === 'total' ? HARDEST_FIRST : reorder(HARDEST_FIRST, column);
    const values = (way: typeof order) =>
      findEntries(entries, ALL, way).map((entry) => {
        return column === 'total' || column === 'peak' ? entry.score[column] : entry[column];
      });
    const back = reorder(order, column);
    expect(back).toEqual({ column, way: -order.way });
    expect(values(back)).toEqual(values(order).reverse());
  });

  test('難度和等級照高低排，不是照字', () => {
    const by = (column: Column) => findEntries(entries, ALL, { column, way: 1 });
    expect(by('difficulty').map(({ difficulty }) => difficulty)).toEqual([
      'BASIC',
      'EXPERT',
      'MASTER',
      'Re:MASTER',
    ]);
    expect(by('level').map(({ level }) => level)).toEqual(['5', '10', '13', '13+']);
    expect(levelsOf([...entries, ...entries])).toEqual(['5', '10', '13', '13+']);
  });
});

test('找曲名不分大小寫、全形半形，可以再加上等級', () => {
  const find = (title: string, level = '') =>
    titles(findEntries(entries, { title, level }, HARDEST_FIRST));
  expect(find(' Abc ')).toEqual(['ＡＢＣ', 'abc']);
  expect(find('ｱｂｃ', '13')).toEqual([]);
  expect(find('ａｂｃ', '13')).toEqual(['ＡＢＣ']);
  expect(find('ｶﾀ')).toEqual(['カタカナ']);
  expect(find('沒有')).toEqual([]);
});
