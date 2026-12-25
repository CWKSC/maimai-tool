// 官譜清單的篩選和排序
import { DIFFICULTIES } from '../../core/simai/parse.ts';
import type { LibraryEntry } from '../../core/types.ts';

export const COLUMNS = {
  title: '曲名',
  type: '類型',
  difficulty: '難度',
  level: '等級',
  notes: '物量',
  total: '總分',
  peak: '尖峰',
};
export type Column = keyof typeof COLUMNS;

/** 照哪一欄排。way 是 1 就由小到大，-1 由大到小 */
export interface Order {
  column: Column;
  way: 1 | -1;
}

export const HARDEST_FIRST: Order = { column: 'total', way: -1 };

/** 點了一欄：同一欄就反過來，換一欄的話，文字由前到後、數字由大到小 */
export function reorder({ column, way }: Order, next: Column): Order {
  if (column === next) return { column, way: way === 1 ? -1 : 1 };
  return { column: next, way: next === 'title' || next === 'type' || next === 'difficulty' ? 1 : -1 };
}

export function findEntries(
  entries: LibraryEntry[],
  { title, level }: { title: string; level: string },
  { column, way }: Order,
): LibraryEntry[] {
  const wanted = simplify(title);
  return entries
    .filter((entry) => simplify(entry.title).includes(wanted) && (!level || entry.level === level))
    .sort((a, b) => way * compare(a, b, column) || compare(a, b, 'title'));
}

/** 有哪些等級，由低到高 */
export function levelsOf(entries: LibraryEntry[]): string[] {
  return [...new Set(entries.map(({ level }) => level))].sort((a, b) => rank(a) - rank(b));
}

function compare(a: LibraryEntry, b: LibraryEntry, column: Column): number {
  switch (column) {
    case 'title':
      return a.title.localeCompare(b.title, 'ja');
    case 'type':
      return a.type.localeCompare(b.type);
    case 'difficulty':
      return DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty);
    case 'level':
      return rank(a.level) - rank(b.level);
    case 'notes':
      return a.notes - b.notes;
    default:
      return a.score[column] - b.score[column];
  }
}

/** 13+ 排在 13 和 14 中間 */
function rank(level: string): number {
  return (parseFloat(level) || 0) + (level.includes('+') ? 0.5 : 0);
}

/** 不分大小寫、全形半形 */
function simplify(title: string): string {
  return title.normalize('NFKC').toLowerCase().trim();
}
