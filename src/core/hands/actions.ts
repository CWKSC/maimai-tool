import { type Point, positionXY } from '../geometry.ts';
import type { HandHint, NoteEvent } from '../types.ts';
import { findSweeps } from './sweeps.ts';

/** 一隻手要做的一件事 */
export interface Action {
  /** 第幾個 event */
  event: number;
  kind: NoteEvent['kind'];
  /** 手碰到的時間、空下來的時間 */
  start: number;
  release: number;
  /** 手碰到的位置、空下來時的位置 */
  from: Point;
  to: Point;
  /** 接在哪些動作後面，是一手掃過來 */
  sweptFrom: Set<Action>;
}

/** 單點占住手多久 */
const TAP = 0.03;
/** 星星可以晚多久起手（不超過滑行時間的 LATE_SHARE） */
const LATE = 0.1;
const LATE_SHARE = 0.4;
/** 星星滑到幾成，手就空了 */
const SLIDE_HELD = 0.85;

/** 排好左右手之後，每隻手做了哪些動作 */
export function actionsOf(events: NoteEvent[], hands: HandHint[]): Action[] {
  const riding = new Map<number, number>();
  for (const { event, ride } of hands) if (ride !== undefined) riding.set(event, ride);
  return toActions(events, riding);
}

/** 要用手做的動作，照開始的時間排。riding 裡的觸碰不用另外按 */
export function toActions(events: NoteEvent[], riding: ReadonlyMap<number, number>): Action[] {
  const actions = events
    .flatMap((event, i): Action[] => {
      if (riding.has(i)) return [];
      const { kind, time, end = time, slideStart = time, path } = event;
      const from = positionXY(event.position);
      if (kind === 'slide') {
        const length = end - slideStart;
        const start = slideStart + Math.min(LATE, LATE_SHARE * length);
        const release = Math.max(start + 0.05, slideStart + SLIDE_HELD * length);
        const to = positionXY(String(path!.at(-1)!.to));
        return [{ event: i, kind, start, release, from, to, sweptFrom: new Set() }];
      }
      const release = Math.max(end, time + TAP);
      return [{ event: i, kind, start: time, release, from, to: from, sweptFrom: new Set() }];
    })
    .sort((a, b) => a.start - b.start);
  findSweeps(actions);
  return actions;
}
