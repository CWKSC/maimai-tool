import { turnEvent } from '../geometry.ts';
import { toSteps } from '../steps.ts';
import type { Chart, NoteEvent, Turn } from '../types.ts';

/** 拍子算到 1/48 拍 */
export const GRID = 48;

/** 16 種轉法，越前面越單純。第一個是不轉 */
export const TURNS: Turn[] = [false, true].flatMap((mirror) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((rotate) => ({ rotate, mirror })),
);

/** 一張譜的每一步。同樣的音是同一個代號，不管 break、EX 和長度 */
export interface Spelled {
  chart: number;
  times: number[];
  /** 和前一步的間隔 */
  gaps: number[];
  /** 每種轉法一列，每步一個代號 */
  codes: number[][];
}

/** 把每張譜的每一步寫成代號，幾張譜共用同一套，所以可以互相比 */
export function spell(charts: Chart[]): Spelled[] {
  /** 一步的音 → 每種轉法的代號 */
  const known = new Map<string, number[]>();
  const codes = new Map<string, number>();
  const codeOf = (text: string) => {
    if (!codes.has(text)) codes.set(text, codes.size);
    return codes.get(text)!;
  };
  return charts.map(({ events }, chart) => {
    const steps = toSteps(events);
    const turned = steps.map((step) => {
      const notes = step.events.map((i) => events[i]);
      const text = write(notes);
      if (!known.has(text)) {
        known.set(
          text,
          TURNS.map((turn) => codeOf(write(notes.map((note) => turnEvent(note, turn))))),
        );
      }
      return known.get(text)!;
    });
    return {
      chart,
      times: steps.map(({ time }) => time),
      gaps: steps.map(({ beat }, i) => Math.round((beat - (steps[i - 1]?.beat ?? 0)) * GRID)),
      codes: TURNS.map((_, turn) => turned.map((step) => step[turn])),
    };
  });
}

function write(notes: NoteEvent[]): string {
  return notes
    .map(({ position, kind, path = [] }) => {
      return position + kind + path.map(({ shape, via = '', to }) => shape + via + to).join('');
    })
    .sort()
    .join('/');
}
