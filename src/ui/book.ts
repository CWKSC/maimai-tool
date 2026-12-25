// 這次貼上的譜。這裡只有資料怎麼變，計算和讀檔案在 useBook.ts
import { DIFFICULTIES } from '../core/simai/parse.ts';
import type { AnalysisResult } from '../core/types.ts';
import { carryHands, type Fixed, NOT_FIXED } from './hands.ts';

/** 一張譜 */
export interface Sheet {
  /** 改了文字重算之後，同一個難度的 id 不變 */
  id: string;
  /** 從哪一份文字來的 */
  source: number;
  chart: AnalysisResult;
  /** 算的時候整份文字是什麼，診斷的位置指的是這裡 */
  text: string;
  /** 文字裡沒有寫的話，是使用者補的 */
  title: string;
  level: string;
  fixed: Fixed;
}

/** 一份貼上或匯入的文字，裡面可以有好幾張譜 */
export interface Source {
  id: number;
  text: string;
  /** 這個 text 算過了沒 */
  isRead: boolean;
  /** 使用者補的曲名和等級 */
  title: string;
  level: string;
  sheets: Sheet[];
}

export interface Book {
  /** 新的在前面。除了輸入框裡的，都至少有一張譜 */
  sources: Source[];
  /** 輸入框裡是哪一份 */
  input: number;
  /** 分析頁打開哪一張、從第幾秒看起。visit 每打開一次加一，讓分析頁重新開始 */
  open: { sheet: string; at?: number; visit: number };
}

export type Change =
  /** 輸入框的字變了。isWhole 是整份換掉：另外開一份，原本的留在清單裡 */
  | { type: 'edit'; id: number; text: string; isWhole: boolean }
  /** 輸入框的字算好了 */
  | { type: 'read'; id: number; text: string; charts: AnalysisResult[] }
  /** 匯入一份。after 是一起匯入的前一份 */
  | { type: 'import'; id: number; text: string; charts: AnalysisResult[]; after?: number }
  /** 把某一份文字放回輸入框 */
  | { type: 'recall'; id: number }
  /** 幫輸入框裡的譜補曲名和等級 */
  | { type: 'name'; title: string; level: string }
  /** 打開一張，從第 at 秒看起 */
  | { type: 'open'; sheet: string; at?: number }
  /** 換成同一首的另一個難度，停在原本的時間 */
  | { type: 'switch'; sheet: string }
  /** 使用者改手 */
  | { type: 'fix'; sheet: string; fixed: Fixed };

export const EMPTY: Book = {
  sources: [toSource(0, '')],
  input: 0,
  open: { sheet: '', visit: 0 },
};

export function sheetsOf(book: Book): Sheet[] {
  return book.sources.flatMap(({ sheets }) => sheets);
}

export function inputOf(book: Book): Source {
  return book.sources.find(({ id }) => id === book.input)!;
}

/** 分析頁打開的那一張。被換掉或改沒了，就是清單的第一張 */
export function openSheet(book: Book): Sheet | undefined {
  const sheets = sheetsOf(book);
  return sheets.find(({ id }) => id === book.open.sheet) ?? sheets[0];
}

/** 同一首歌的放一起，難度由低到高。沒有曲名的，同一份文字裡的才算同一首 */
export function groupSongs(sheets: Sheet[]): Sheet[][] {
  const songs = Map.groupBy(sheets, ({ title, source }) => title || source);
  const rank = ({ chart }: Sheet) => DIFFICULTIES.indexOf(chart.difficulty);
  return [...songs.values()].map((song) => song.sort((a, b) => rank(a) - rank(b)));
}

export function reduce(book: Book, change: Change): Book {
  switch (change.type) {
    case 'edit': {
      const { id, text, isWhole } = change;
      // 清空也算換一份，清單裡的才不會跟著不見
      if (isWhole || !text.trim()) return putIn(book, toSource(id, text));
      return update(book, book.input, (source) => ({ ...source, text, isRead: false }));
    }
    case 'read': {
      const { id, text, charts } = change;
      const source = book.sources.find((other) => other.id === id);
      // 算的時候又改了，等下一次
      if (source?.text !== text) return book;
      const filled = fill(book, id, charts);
      return source.sheets.length > 0 ? filled : openFirst(filled, id);
    }
    case 'import': {
      const { id, text, charts, after } = change;
      const source = toSource(id, text);
      const place = book.sources.findIndex((other) => other.id === after);
      if (place < 0) return openFirst(fill(putIn(book, source), id, charts), id);
      return fill({ ...book, sources: book.sources.toSpliced(place + 1, 0, source) }, id, charts);
    }
    case 'recall':
      return dropEmpty({ ...book, input: change.id });
    case 'name':
      return update(book, book.input, (source) => {
        const { title, level } = change;
        const sheets = source.sheets.map((sheet) => ({ ...sheet, ...nameSheet(sheet.chart, change) }));
        return { ...source, title, level, sheets };
      });
    case 'open': {
      const { sheet, at } = change;
      // 沒說要看哪裡、又是同一張，就停在原本的地方
      const isSame = at === undefined && sheet === openSheet(book)?.id;
      const open = isSame ? { ...book.open, sheet } : { sheet, at, visit: book.open.visit + 1 };
      return { ...book, open };
    }
    case 'switch':
      return { ...book, open: { ...book.open, sheet: change.sheet } };
    case 'fix': {
      const { sheet, fixed } = change;
      const sources = book.sources.map((source) => ({
        ...source,
        sheets: source.sheets.map((other) => (other.id === sheet ? { ...other, fixed } : other)),
      }));
      return { ...book, sources };
    }
  }
}

function toSource(id: number, text: string): Source {
  return { id, text, isRead: !text.trim(), title: '', level: '', sheets: [] };
}

function update(book: Book, id: number, change: (source: Source) => Source): Book {
  const sources = book.sources.map((source) => (source.id === id ? change(source) : source));
  return { ...book, sources };
}

/** 新的一份放在最前面，也放進輸入框 */
function putIn(book: Book, source: Source): Book {
  return dropEmpty({ ...book, sources: [source, ...book.sources], input: source.id });
}

function dropEmpty(book: Book): Book {
  const isKept = ({ id, sheets }: Source) => id === book.input || sheets.length > 0;
  return { ...book, sources: book.sources.filter(isKept) };
}

function openFirst(book: Book, id: number): Book {
  const [first] = book.sources.find((source) => source.id === id)!.sheets;
  if (!first) return book;
  return { ...book, open: { sheet: first.id, visit: book.open.visit + 1 } };
}

/** 放進一份文字算好的譜。同一首同一個難度，新的換掉舊的，指定過的手接過來 */
function fill(book: Book, id: number, charts: AnalysisResult[]): Book {
  const own = book.sources.find((source) => source.id === id)!;
  const replaced = (chart: AnalysisResult) => sheetsOf(book).find((sheet) => isSame(sheet.chart, chart));
  const sheets = charts.map((chart): Sheet => {
    const { difficulty, events } = chart;
    const old = own.sheets.find((sheet) => sheet.chart.difficulty === difficulty) ?? replaced(chart);
    return {
      id: `${id} ${difficulty}`,
      source: id,
      chart,
      text: own.text,
      ...nameSheet(chart, own),
      fixed: old ? carryHands(old.fixed, old.chart.events, events) : NOT_FIXED,
    };
  });
  const sources = book.sources.map((source) => {
    if (source.id === id) return { ...source, isRead: true, sheets };
    const rest = source.sheets.filter((sheet) => !charts.some((chart) => isSame(sheet.chart, chart)));
    return { ...source, sheets: rest };
  });
  // 輸入框裡那份的譜全被換掉了，輸入框也換成新的這份
  const isReplaced = sources.some(({ id: other, sheets }, i) => {
    return other === book.input && sheets.length === 0 && book.sources[i].sheets.length > 0;
  });
  return dropEmpty({ ...book, sources, input: isReplaced ? id : book.input });
}

function isSame(a: AnalysisResult, b: AnalysisResult): boolean {
  return a.title !== '' && a.title === b.title && a.difficulty === b.difficulty;
}

/** 文字裡有寫就照寫的 */
function nameSheet(chart: AnalysisResult, given: { title: string; level: string }) {
  return { title: chart.title || given.title, level: chart.level || given.level };
}
