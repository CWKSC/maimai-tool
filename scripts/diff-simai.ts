// 和 simai.js 逐個音比對 tests/corpus 的譜：npm run diff:simai
//
// simai.js 有幾個已知的錯誤和讀不了的寫法。比之前先照它的做法改我們的結果（asSimaiJs），
// 或把它讀不了的地方換掉（readable），所以剩下的不同都是沒有解釋的：印出來，結束代碼是 1。
import { readFileSync } from 'node:fs';
import { type Note, NoteType, SimaiConvert } from 'simai.js';
import { splitFields } from '../src/core/simai/fields.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import type { Chart, NoteEvent } from '../src/core/types.ts';
import { corpusFiles } from './corpus.ts';

/** 秒數相差在這以內算相同，只留給浮點數的誤差 */
const TOLERANCE = 1e-6;

/** 兩邊都換成這個再比。what 是秒數以外的東西 */
interface Mark {
  what: string;
  time: number;
  wait: number;
  length: number;
}

const explained = new Map<string, number>();
const explain = (reason: string) => explained.set(reason, (explained.get(reason) ?? 0) + 1);

/** 照 simai.js 的做法，這個音會變成什麼 */
function asSimaiJs(event: NoteEvent, source: string, chart: Chart): Mark {
  const text = /^[^,/`*]*/.exec(source.slice(event.at))![0].replace(/\s+/g, '');
  const start = event.slideStart ?? event.time;
  const mark = { time: event.time, wait: start - event.time, length: (event.end ?? start) - start };
  let ex = event.ex;

  const order = source.slice(source.lastIndexOf(',', event.at) + 1, event.at).split('`').length - 1;
  if (order > 0) {
    explain('反引號：simai.js 不錯開，我們照規格一組晚 1 毫秒');
    mark.time -= order * 0.001;
  }
  if (event.kind === 'slide' && text.includes('#')) {
    explain('星星時長有 #：simai.js 把最前面的數字當成分拍或秒數');
    const bpm = chart.tempo.findLast((tempo) => tempo.beat <= event.beat)!.bpm;
    mark.length = [...text.matchAll(/\[(.*?)\]/g)].reduce((sum, [, written]) => {
      const first = parseFloat(written);
      const count = written.split(':')[1];
      const tempo = /^[^#]*#[^#]*$/.test(written) ? first : bpm;
      return sum + (count === undefined ? first : (240 / tempo / first) * Number(count));
    }, 0);
  }
  if (event.kind.endsWith('hold') && !text.includes('[')) {
    explain('沒寫長度的長壓：simai.js 當成 0 秒，我們照規格是 [1280:1]');
    mark.length = 0;
  }
  if (event.kind.startsWith('touch') && text.includes('f') && !ex) {
    explain('煙火：simai.js 會順便標成 EX');
    ex = true;
  }
  const path = event.path?.map((step) => `${step.via ?? ''}${step.to}`);
  const kind = event.kind.replace('touch', '') || 'tap';
  return { ...mark, what: describe(event.position, kind, event.break, ex, !!event.star, path) };
}

/** 把 simai.js 讀不了的地方換掉：我們看不懂的字拿掉，{} 和 () 移到那一格的最前面 */
function readable(chart: Chart, source: string, at: number, length: number): string {
  let text = source;
  for (const { at, text: part } of chart.diagnostics) {
    explain('譜裡的筆誤：我們記成診斷，兩邊都不比');
    const blank = part.replace(/(\(.*?\)|\{.*?\})|[^\s]/g, (_, timing) => timing ?? ' ');
    text = text.slice(0, at) + blank + text.slice(at + part.length);
  }
  const cells = text.slice(at, at + length).replace(/\|\|.*/g, '').split(',');
  return cells
    .map((cell) => {
      const notes = cell.replace(/\(.*?\)|\{.*?\}/g, '');
      const moved = (cell.match(/\(.*?\)|\{.*?\}/g) ?? []).join('') + notes;
      if (/\S\s*[({]/.test(cell.replace(/^\s*(\(.*?\)\s*|\{.*?\}\s*)*/, ''))) {
        explain('{} 或 () 寫在音的後面：simai.js 整張讀不了，移到前面再比');
      }
      return moved;
    })
    .join(',');
}

function fromSimaiJs(note: Note, time: number): Mark[] {
  const position = note.location.toString();
  const marks: Mark[] = [];
  const isBreak = note.type === NoteType.Break;
  const isHold = note.length !== undefined && !note.slidePaths.length;
  if (note.type !== NoteType.ForceInvalidate) {
    const what = describe(position, isHold ? 'hold' : 'tap', isBreak, note.isEx, note.isStar);
    marks.push({ what, time, wait: 0, length: isHold ? note.length! : 0 });
  }
  for (const { delay, duration, type, segments } of note.slidePaths) {
    const path = segments.map((segment) => segment.vertices.map(String).join(''));
    const what = describe(position, 'slide', type === NoteType.Break, false, false, path);
    marks.push({ what, time, wait: delay, length: duration });
  }
  return marks;
}

function describe(
  position: string,
  kind: string,
  isBreak: boolean,
  isEx: boolean,
  isStar: boolean,
  path: string[] = [],
): string {
  const flags = (isBreak ? ' BREAK' : '') + (isEx ? ' EX' : '') + (isStar ? ' 星星頭' : '');
  return `${position} ${kind}${flags}${path.length ? ` 經過 ${path.join('、')}` : ''}`;
}

const print = (mark: Mark) =>
  `${mark.what}，第 ${mark.time.toFixed(4)} 秒，等 ${mark.wait.toFixed(4)}，長 ${mark.length.toFixed(4)}`;

let charts = 0;
let notes = 0;
const unexplained: string[] = [];

for (const { name, file } of corpusFiles()) {
  const source = readFileSync(file, 'utf8');
  const fields = [...splitFields(source).values()];
  for (const chart of parseCharts(source)) {
    const field = fields.findLast((candidate) => candidate.at <= chart.events[0].at)!;
    const ours = chart.events.map((event) => asSimaiJs(event, source, chart));
    const collections = SimaiConvert.deserialize(
      readable(chart, source, field.at, field.text.length),
    ).noteCollections;
    const waiting = Map.groupBy(ours, (mark) => mark.what);
    for (const collection of collections) {
      for (const theirs of collection.flatMap((note) => fromSimaiJs(note, collection.time))) {
        const list = waiting.get(theirs.what) ?? [];
        const same = list.findIndex((mark) =>
          (['time', 'wait', 'length'] as const).every(
            (key) => Math.abs(mark[key] - theirs[key]) < TOLERANCE,
          ),
        );
        if (same >= 0) list.splice(same, 1);
        else unexplained.push(`${name} ${chart.difficulty} 只有 simai.js 有：${print(theirs)}`);
      }
    }
    for (const mark of [...waiting.values()].flat()) {
      unexplained.push(`${name} ${chart.difficulty} 只有我們有：${print(mark)}`);
    }
    charts++;
    notes += ours.length;
  }
}

console.log(`${charts} 張、${notes} 個音`);
for (const [reason, count] of explained) console.log(`有解釋的 ${count} 個：${reason}`);
console.log(`沒有解釋的 ${unexplained.length} 個`);
for (const line of unexplained.slice(0, 30)) console.log(`  ${line}`);
process.exitCode = unexplained.length ? 1 : 0;
