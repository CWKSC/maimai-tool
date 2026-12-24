import type { NoteEvent, PathStep, SlideShape } from '../types.ts';
import { type Length, parseLength } from './length.ts';

/** 還沒放上時間軸的音：時間從 0 算，at 是第幾個字 */
export type LooseNote = Omit<NoteEvent, 'beat'>;

/** 看不懂的部分：第 from 個字到第 to 個字前 */
interface Problem {
  from: number;
  to: number;
  reason: string;
}

/** 沒寫長度的長壓等於 [1280:1]（官方規格） */
const SHORTEST_HOLD = 240 / 1280;

const PLACE = /^(?:([1-8])|([ABDE][1-8])|C[12]?)/;
/** b 是 break、x 是 EX、h 是長壓、f 是煙火、$ @ ? ! 改星星頭；順序不拘 */
const MARKS = /[bxhf$@?!]*/y;
const SHAPE = /pp|qq|[-<>^vpqszwV]/y;

/** 讀一個音，例如 1b、5h[2:1]、1-4[8:3]*-6[8:5]。text 裡沒有空白、/、反引號 */
export function readNote(text: string, bpm: number): { notes: LooseNote[]; problems: Problem[] } {
  const notes: LooseNote[] = [];
  const problems: Problem[] = [];
  const add = (position: string, at: number, rest: Partial<LooseNote> = {}) => {
    notes.push({ time: 0, position, kind: 'tap', break: false, ex: false, at, ...rest });
  };

  // 12 等於 1/2，只有單點可以這樣寫
  if (/^[1-8]{2,}$/.test(text)) {
    [...text].forEach((key, i) => add(key, i));
    return { notes, problems };
  }

  const place = PLACE.exec(text);
  if (!place) {
    problems.push({ from: 0, to: text.length, reason: '看不出是哪個位置' });
    return { notes, problems };
  }
  const key = place[1];
  const position = key ?? place[2] ?? 'C';
  let i = place[0].length;
  let marks = match(MARKS, text, i);
  i += marks.length;

  if (key && match(SHAPE, text, i)) {
    if (!/[?!]/.test(marks)) {
      const star = marks.includes('@') ? {} : { star: true };
      add(key, 0, { break: marks.includes('b'), ex: marks.includes('x'), ...star });
    }
    for (const part of text.slice(i).split('*')) {
      const slide = readSlide(part, Number(key), bpm);
      if (slide.note) add(key, i, slide.note);
      // 只有一個 * 時沒有字可以標，就標那個 *
      if (!part) problems.push({ from: i - 1, to: i, reason: '* 後面沒有星星' });
      else if (slide.problem) {
        const { from, to, reason } = slide.problem;
        problems.push({ from: i + from, to: i + to, reason });
      }
      i += part.length + 1;
    }
    return { notes, problems };
  }

  let end: number | undefined;
  if (marks.includes('h')) {
    end = SHORTEST_HOLD / bpm;
    const bracket = readBracket(text, i, bpm);
    if (bracket) {
      if (bracket.length) end = bracket.length.duration;
      else problems.push({ from: i, to: bracket.to, reason: bracket.reason });
      i = bracket.to;
      const more = match(MARKS, text, i);
      marks += more;
      i += more.length;
    }
  }
  add(position, 0, {
    kind: end === undefined ? (key ? 'tap' : 'touch') : key ? 'hold' : 'touchhold',
    break: marks.includes('b'),
    ex: marks.includes('x'),
    ...(end === undefined ? {} : { end }),
    ...(marks.includes('$') ? { star: true } : {}),
  });
  if (i < text.length) problems.push(leftover(text, i));
  return { notes, problems };
}

/** 讀一條星星軌道，例如 -4q7-2[1:2]。head 是起手的鍵 */
function readSlide(
  text: string,
  head: number,
  bpm: number,
): { note?: Partial<LooseNote>; problem?: Problem } {
  const fail = (reason: string) => ({ problem: { from: 0, to: text.length, reason } });
  const path: PathStep[] = [];
  /** 每一段的時長，沒寫的是 null */
  const lengths: (Length | null)[] = [];
  let isBreak = false;
  let i = 0;
  const skipBreak = () => {
    for (; text[i] === 'b'; i++) isBreak = true;
  };

  for (;;) {
    const shape = match(SHAPE, text, i) as SlideShape | '';
    if (!shape) break;
    i += shape.length;
    const keys = match(shape === 'V' ? /[1-8]{2}/y : /[1-8]/y, text, i);
    if (!keys) return fail('星星沒有寫終點');
    i += keys.length;
    const step = { shape, from: path.at(-1)?.to ?? head, to: Number(keys.at(-1)) };
    path.push(shape === 'V' ? { ...step, via: Number(keys[0]) } : step);
    skipBreak();
    const bracket = readBracket(text, i, bpm);
    if (bracket && !bracket.length) return fail(bracket.reason);
    lengths.push(bracket?.length ?? null);
    i = bracket?.to ?? i;
    skipBreak();
  }

  if (!path.length) return fail('看不出星星的形狀');
  const written = lengths.filter((length) => length !== null);
  if (!written.length) return fail('星星沒有寫時長');
  // 時長只寫在最後，或每一段都寫；其他寫法不知道每段多長
  if (written.length < path.length && !(written.length === 1 && lengths.at(-1))) {
    return fail('有幾段星星沒有寫時長');
  }
  const slideStart = written[0].wait;
  const end = written.reduce((sum, length) => sum + length.duration, slideStart);
  return {
    note: { kind: 'slide', slideStart, end, path, break: isBreak },
    ...(i < text.length ? { problem: leftover(text, i) } : {}),
  };
}

/** 讀第 i 個字開始的方括號；那裡不是方括號就回傳 null */
function readBracket(text: string, i: number, bpm: number) {
  if (text[i] !== '[') return null;
  const close = text.indexOf(']', i);
  if (close < 0) return { to: text.length, length: null, reason: '長度少了 ]' };
  return {
    to: close + 1,
    length: parseLength(text.slice(i + 1, close), bpm),
    reason: '看不懂這個長度',
  };
}

/** 一個音讀完了，後面還有多的字 */
function leftover(text: string, from: number): Problem {
  const reason = PLACE.test(text.slice(from)) ? '前面少了 / 嗎？這裡沒有讀' : '看不懂這幾個字';
  return { from, to: text.length, reason };
}

/** 從第 i 個字開始比對，沒有就是空字串。pattern 要有 y */
function match(pattern: RegExp, text: string, i: number): string {
  pattern.lastIndex = i;
  return pattern.exec(text)?.[0] ?? '';
}
