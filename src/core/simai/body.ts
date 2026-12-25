import type { Chart, NoteEvent } from '../types.ts';
import { type LooseNote, readNote } from './note.ts';

type Body = Pick<Chart, 'tempo' | 'events' | 'diagnostics' | 'end'>;

/** 用反引號隔開的音，一組比一組晚 1 毫秒（官方規格） */
const PSEUDO_EACH = 0.001;
/** 整張譜都沒寫 BPM 時先用這個 */
const DEFAULT_BPM = 120;
/** 一張譜最多幾秒。超過一定是數字打錯，照算的話時間軸會吃光記憶體 */
const LONGEST = 3600;

/**
 * 讀譜面本文：source 的 start 到 stop。
 * 照官方規格 https://w.atwiki.jp/simai/pages/1003.html 。看不懂的部分記進 diagnostics，
 * 其餘照算，不會因為一個錯字放棄整張譜。
 */
export function parseBody(source: string, start: number, stop: number, wholeBpm = 0): Body {
  const body: Body = { tempo: [], events: [], diagnostics: [], end: 0 };
  let time = 0;
  let beat = 0;
  let bpm = 0;
  let divider = 4;
  /** {#秒} 指定的一格長度，0 代表照 divider 算 */
  let cellSeconds = 0;
  /** 兩個逗號之間的字，去掉空白和註解；cellAt 是每個字在原文的位置 */
  let cell = '';
  let cellAt: number[] = [];

  const report = (from: number, to: number, reason: string) => {
    body.diagnostics.push({ at: from, text: source.slice(from, to), reason });
  };

  const setBpm = (value: number) => {
    bpm = value;
    const last = body.tempo.at(-1);
    if (last?.time === time) last.bpm = value;
    else if (last?.bpm !== value) body.tempo.push({ time, beat, bpm });
  };
  const needBpm = (at: number) => {
    if (bpm) return;
    if (!wholeBpm) report(at, at + 1, `前面沒有寫 BPM，先當成 ${DEFAULT_BPM}`);
    setBpm(wholeBpm || DEFAULT_BPM);
  };

  /** 讀 (BPM) 或 {分拍}，回傳讀到哪裡 */
  const readTiming = (from: number) => {
    const isBpm = source[from] === '(';
    const close = isBpm ? ')' : '}';
    let to = from + 1;
    while (to < stop && !`${close}({,`.includes(source[to])) to++;
    if (source[to] !== close) {
      report(from, to, `少了 ${close}`);
      return to;
    }
    const text = source.slice(from + 1, to).replace(/\s+/g, '');
    const inSeconds = !isBpm && text.startsWith('#');
    const value = Number(inSeconds ? text.slice(1) : text);
    if (!(value > 0 && value < Infinity)) {
      report(from, to + 1, isBpm ? '看不懂這個 BPM' : '看不懂這個分拍');
    } else if (isBpm) setBpm(value);
    else if (inSeconds) cellSeconds = value;
    else [divider, cellSeconds] = [value, 0];
    return to + 1;
  };

  /** 讀 <HS*1.5> 這種指令，回傳讀到哪裡。變速只影響顯示，不影響時間，所以不算看不懂 */
  const readCommand = (from: number) => {
    let to = from + 1;
    while (to < stop && !'>\r\n'.includes(source[to])) to++;
    if (source[to] !== '>') {
      report(from, to, '少了 >');
      return to;
    }
    if (!/^<(?:HS?|SV?)\*/.test(source.slice(from, to))) report(from, to + 1, '看不懂這個指令');
    return to + 1;
  };

  /** 讀完兩個逗號之間的音 */
  const readCell = () => {
    if (!cell) return;
    needBpm(cellAt[0]);
    let from = 0;
    cell.split('`').forEach((group, order) => {
      const at = time + order * PSEUDO_EACH;
      for (const text of group.split('/')) {
        // 1//2 或 1/ 多寫的 / 不影響，不用回報
        if (text) {
          const { notes, problems } = readNote(text, bpm);
          const reportPart = (a: number, b: number, reason: string) =>
            report(cellAt[from + a], cellAt[from + b - 1] + 1, reason);
          for (const p of problems) reportPart(p.from, p.to, p.reason);
          for (const note of notes) {
            const event = place(note, at, beat, cellAt[from + note.at]);
            if ((event.end ?? 0) <= LONGEST) body.events.push(event);
            else reportPart(note.at, text.length, '超過一小時，數字打錯了嗎？先略過');
          }
        }
        from += text.length + 1;
      }
    });
    cell = '';
    cellAt = [];
  };

  for (let i = start; i < stop; ) {
    const c = source[i];
    if (/\s/.test(c)) i++;
    else if (source.startsWith('||', i)) {
      while (i < stop && !'\r\n'.includes(source[i])) i++;
    } else if (c === '(' || c === '{') i = readTiming(i);
    else if (c === '<' && /[A-Za-z]/.test(source[i + 1] ?? '')) i = readCommand(i);
    else if (c === ',') {
      readCell();
      needBpm(i);
      const next = time + (cellSeconds || 240 / bpm / divider);
      if (next > LONGEST) {
        report(i, i + 1, '超過一小時，數字打錯了嗎？從這裡開始沒有讀');
        break;
      }
      time = next;
      beat += cellSeconds ? (cellSeconds * bpm) / 60 : 4 / divider;
      i++;
    } else if (c === 'E' && !/[0-9A-Za-z]/.test(source[i + 1] ?? '')) break;
    else {
      cell += c;
      cellAt.push(i++);
    }
  }
  readCell();

  body.events.sort((a, b) => a.time - b.time);
  body.end = body.events.reduce((end, event) => Math.max(end, event.end ?? event.time), time);
  return body;
}

/** 把一個音放到時間軸上 */
function place(note: LooseNote, time: number, beat: number, at: number): NoteEvent {
  const event: NoteEvent = { ...note, time, beat, at };
  if (note.slideStart !== undefined) event.slideStart = time + note.slideStart;
  if (note.end !== undefined) event.end = time + note.end;
  return event;
}
