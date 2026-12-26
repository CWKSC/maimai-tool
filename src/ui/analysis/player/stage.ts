// 播放中的圓盤：某一刻看得到哪些音，各在哪裡
import { distance, type Point, positionXY } from '../../../core/geometry.ts';
import { slideStrokes } from '../../../core/slide-path.ts';
import type { NoteEvent } from '../../../core/types.ts';

/** 剛出現時離中心多遠（外圈是 1），長到原本的大小要花飛行時間的幾成 */
const BIRTH = 0.2;
const GROWING = 0.25;
/** 按到之後多久才完全消失（秒） */
const FADE = 0.12;

interface Mark {
  /** 第幾個 event */
  event: number;
  /** 多不透明，0–1 */
  opacity: number;
}

/** 飛向外圈的單點和長壓 */
export interface Flying extends Mark {
  kind: 'key';
  at: Point;
  /** 長壓的尾巴 */
  tail?: Point;
  /** 多大，1 是原本的大小 */
  size: number;
}

/** 觸碰 */
export interface Closing extends Mark {
  kind: 'touch';
  at: Point;
  /** 外框還差多遠才合起來，1 到 0 */
  gap: number;
  /** 觸碰長壓還要壓幾成，1 到 0 */
  left?: number;
}

/** 星星的軌道，扇形有三筆 */
export interface Sliding extends Mark {
  kind: 'slide';
  strokes: { rest: Point[]; star: Point }[];
  /** 開始滑了沒 */
  isMoving: boolean;
}

export type Shown = Flying | Closing | Sliding;

/** 第 time 秒看得到的，早按的在前面。音在按下去之前 lead 秒出現 */
export function showAt(events: NoteEvent[], time: number, lead: number): Shown[] {
  return events.flatMap((note, event): Shown[] => {
    const { time: hit, end = hit, position, kind } = note;
    if (time < hit - lead || time >= end + FADE) return [];
    /** 離那一刻還有多遠：0 是剛出現，1 是到了 */
    const near = (at: number) => clamp(1 - (at - time) / lead);
    const opacity = time > end ? 1 - (time - end) / FADE : 1;

    if (kind === 'slide') {
      const start = note.slideStart!;
      const share = clamp((time - start) / (end - start || 1));
      const strokes = slideStrokes(note.path!).map((stroke) => cut(stroke, share));
      return [{ kind, event, opacity: opacity * near(hit), strokes, isMoving: time >= start }];
    }
    const isLong = note.end !== undefined;
    const place = positionXY(position);
    if (kind === 'touch' || kind === 'touchhold') {
      const left = isLong ? clamp((end - time) / (end - hit || 1)) : undefined;
      return [{ kind: 'touch', event, opacity: opacity * near(hit), at: place, gap: 1 - near(hit), left }];
    }
    const fly = (at: number): Point => {
      const reach = BIRTH + (1 - BIRTH) * clamp((near(at) - GROWING) / (1 - GROWING));
      return [place[0] * reach, place[1] * reach];
    };
    const size = clamp(near(hit) / GROWING);
    return [{ kind: 'key', event, opacity, at: fly(hit), tail: isLong ? fly(end) : undefined, size }];
  });
}

/** 從頭走了整條長度的 share，剩下的軌道和走到的地方 */
export function cut(stroke: Point[], share: number): { rest: Point[]; star: Point } {
  const lengths = stroke.slice(1).map((point, i) => distance(stroke[i], point));
  let left = lengths.reduce((sum, length) => sum + length, 0) * share;
  for (const [i, length] of lengths.entries()) {
    if (left < length) {
      const [from, to] = [stroke[i], stroke[i + 1]];
      const part = left / length;
      const star: Point = [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
      return { rest: [star, ...stroke.slice(i + 1)], star };
    }
    left -= length;
  }
  const star = stroke.at(-1)!;
  return { rest: [star], star };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}
