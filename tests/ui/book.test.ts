import { describe, expect, test } from 'vitest';
import { analyzeCharts } from '../../src/core/analyze.ts';
import {
  type Book,
  EMPTY,
  groupSongs,
  inputOf,
  openSheet,
  reduce,
  sheetsOf,
} from '../../src/ui/book.ts';

const NOTES = '(120){4}1,2,3,4,5,6,7,8,';
const MASTER = `&title=甲\n&lv_5=12\n&inote_5=${NOTES}E\n`;
const EXPERT = `&title=甲\n&lv_4=9\n&inote_4=${NOTES}E\n`;
const OTHER = `&title=乙\n&lv_5=13\n&inote_5=${NOTES}E\n`;

let count = 1;
/** 輸入框變了，再把算好的放進來，和 useBook.ts 的順序一樣 */
function enter(book: Book, text: string, isWhole: boolean): Book {
  const edited = reduce(book, { type: 'edit', id: count++, text, isWhole });
  const { id, isRead } = inputOf(edited);
  if (isRead) return edited;
  return reduce(edited, { type: 'read', id, text, charts: analyzeCharts(text) });
}
const paste = (book: Book, text: string) => enter(book, text, true);
const correct = (book: Book, text: string) => enter(book, text, false);
/** 一次匯入好幾份 */
function load(book: Book, texts: string[]): Book {
  let after: number | undefined;
  for (const text of texts) {
    const id = count++;
    book = reduce(book, { type: 'import', id, text, charts: analyzeCharts(text), after });
    after = id;
  }
  return book;
}
const list = (book: Book) =>
  sheetsOf(book).map(({ title, chart, level }) => `${title} ${chart.difficulty} ${level}`);
const fix = (book: Book, sheet: string, event: number) =>
  reduce(book, { type: 'fix', sheet, fixed: new Map([[event, 'L']]) });

describe('貼上和修改', () => {
  test('整份換掉是加一張，改原本的文字是更新那一張', () => {
    const two = paste(paste(EMPTY, MASTER), OTHER);
    expect(list(two)).toEqual(['乙 MASTER 13', '甲 MASTER 12']);
    const [before] = sheetsOf(two);
    const corrected = correct(two, OTHER.replace('13', '13+'));
    expect(list(corrected)).toEqual(['乙 MASTER 13+', '甲 MASTER 12']);
    expect(sheetsOf(corrected)[0].id).toBe(before.id);
  });

  test('同一首同一個難度，新的換掉舊的；不同難度都留著', () => {
    const both = paste(paste(EMPTY, MASTER), EXPERT);
    expect(list(both)).toEqual(['甲 EXPERT 9', '甲 MASTER 12']);
    const again = paste(both, MASTER.replace('12', '12+'));
    expect(list(again)).toEqual(['甲 MASTER 12+', '甲 EXPERT 9']);
  });

  test('改過的手接到同一個音上', () => {
    const pasted = paste(EMPTY, MASTER);
    const fixed = fix(pasted, sheetsOf(pasted)[0].id, 2);
    // 前面多了一個音、BPM 也變了
    const changed = MASTER.replace('(120){4}1,', '(150){4}1/8,');
    expect([...sheetsOf(correct(fixed, changed))[0].fixed]).toEqual([[3, 'L']]);
    expect([...sheetsOf(paste(fixed, changed))[0].fixed]).toEqual([[3, 'L']]);
    // 那個音不見了
    expect(sheetsOf(correct(fixed, MASTER.replace('3,', '6,')))[0].fixed.size).toBe(0);
  });

  test('清空輸入框，清單裡的還在；空的那份不會留下來', () => {
    const cleared = correct(paste(EMPTY, MASTER), '');
    expect(inputOf(cleared).text).toBe('');
    expect(list(cleared)).toEqual(['甲 MASTER 12']);
    expect(paste(cleared, OTHER).sources).toHaveLength(2);
  });

  test('算的時候又改了字，之前算的不算數', () => {
    const pasted = paste(EMPTY, MASTER);
    const edited = reduce(pasted, { type: 'edit', id: 0, text: `${MASTER} `, isWhole: false });
    const { id } = inputOf(edited);
    expect(reduce(edited, { type: 'read', id, text: MASTER, charts: [] })).toBe(edited);
  });

  test('改到找不到譜面，那張就不列', () => {
    expect(list(correct(paste(EMPTY, MASTER), '這不是譜面'))).toEqual([]);
  });
});

describe('匯入和回去看原文', () => {
  test('照順序列出來，輸入框和分析頁都是第一份', () => {
    const loaded = load(paste(EMPTY, EXPERT), [MASTER, OTHER]);
    expect(list(loaded)).toEqual(['甲 MASTER 12', '乙 MASTER 13', '甲 EXPERT 9']);
    expect(inputOf(loaded).text).toBe(MASTER);
    expect(openSheet(loaded)).toBe(sheetsOf(loaded)[0]);
  });

  test('把那張譜的文字放回輸入框', () => {
    const loaded = load(EMPTY, [MASTER, OTHER]);
    const { source } = sheetsOf(loaded)[1];
    const recalled = reduce(correct(loaded, ''), { type: 'recall', id: source });
    expect(inputOf(recalled).text).toBe(OTHER);
    expect(list(recalled)).toEqual(['甲 MASTER 12', '乙 MASTER 13']);
  });

  test('輸入框裡的譜全被後來的換掉，輸入框也換成後來的', () => {
    const newer = MASTER.replace('12', '12+');
    const loaded = load(EMPTY, [MASTER, newer]);
    expect(list(loaded)).toEqual(['甲 MASTER 12+']);
    expect(inputOf(loaded).text).toBe(newer);
  });
});

describe('曲名', () => {
  test('文字裡沒寫的才補，重算之後還在', () => {
    const named = (text: string) =>
      reduce(paste(EMPTY, text), { type: 'name', title: '自己補的', level: '10' });
    expect(list(named(NOTES))).toEqual(['自己補的  10']);
    expect(list(correct(named(NOTES), `${NOTES}1,`))).toEqual(['自己補的  10']);
    expect(list(named(MASTER))).toEqual(['甲 MASTER 12']);
  });

  test('同一首放一起，難度由低到高；沒有曲名的，貼一次算一首', () => {
    const book = [MASTER, OTHER, EXPERT, NOTES, NOTES].reduce(paste, EMPTY);
    const songs = groupSongs(sheetsOf(book)).map((song) =>
      song.map(({ title, chart }) => `${title} ${chart.difficulty}`),
    );
    expect(songs).toEqual([[' '], [' '], ['甲 EXPERT', '甲 MASTER'], ['乙 MASTER']]);
  });
});

describe('打開分析', () => {
  const book = load(EMPTY, [MASTER, OTHER]);
  const [first, second] = sheetsOf(book).map(({ id }) => id);
  const visit = (next: Book) => next.open.visit - book.open.visit;

  test('回到同一張，停在原本的地方；換一張、指定時間才重來', () => {
    expect(visit(reduce(book, { type: 'open', sheet: first }))).toBe(0);
    expect(visit(reduce(book, { type: 'open', sheet: second }))).toBe(1);
    expect(visit(reduce(book, { type: 'open', sheet: first, at: 1 }))).toBe(1);
  });

  test('換難度停在原本的時間', () => {
    const switched = reduce(book, { type: 'switch', sheet: second });
    expect([openSheet(switched)?.id, visit(switched)]).toEqual([second, 0]);
  });

  test('打開的那張改沒了，就是清單的第一張', () => {
    const recalled = reduce(book, { type: 'recall', id: sheetsOf(book)[1].source });
    const opened = reduce(recalled, { type: 'open', sheet: second });
    expect(openSheet(correct(opened, '沒有譜'))?.id).toBe(first);
    expect(openSheet(EMPTY)).toBeUndefined();
  });
});
