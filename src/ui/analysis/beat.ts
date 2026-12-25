// 圓盤上的一拍：有哪些音、先後順序、手怎麼移動、滑到哪些星星
import { distance, type Point } from '../../core/geometry.ts';
import type { Action } from '../../core/hands/actions.ts';
import { slideStrokes } from '../../core/slide-path.ts';
import { SAME_TIME, toSteps } from '../../core/steps.ts';
import type { Hand, HandHint, NoteEvent } from '../../core/types.ts';
import { RECENT } from '../notes/lanes.ts';

/** 同一隻手在同一個位置按的 */
export interface Dot {
  position: string;
  hand: Hand;
  /** 這一拍裡的第幾步，從 1 算起 */
  numbers: number[];
  /** 第一次按的那個音 */
  event: number;
  isSelected: boolean;
  /** 另一隻手也按了這個位置，要左右錯開 */
  isShared: boolean;
}

export interface Arrow {
  event: number;
  hand: Hand;
  from: Point;
  to: Point;
}

export interface Track {
  event: number;
  hand: Hand;
  strokes: Point[][];
}

/** 移動不到這麼遠就不畫箭頭，會被音蓋住 */
const NEAR = 0.34;

/** 第 from 秒到第 to 秒 */
export function readBeat(
  events: NoteEvent[],
  hands: HandHint[],
  actions: Action[],
  from: number,
  to: number,
  selected?: number,
): { dots: Dot[]; arrows: Arrow[]; tracks: Track[] } {
  const isInside = (time: number) => time > from - SAME_TIME && time < to - SAME_TIME;

  const dots: Dot[] = [];
  toSteps(events, ({ kind, time }) => kind !== 'slide' && isInside(time)).forEach((step, i) => {
    for (const event of step.events) {
      const { position } = events[event];
      const { hand } = hands[event];
      const isSelected = event === selected;
      const here = dots.filter((dot) => dot.position === position);
      const same = here.find((dot) => dot.hand === hand);
      if (same) {
        same.numbers.push(i + 1);
        same.isSelected ||= isSelected;
        continue;
      }
      for (const dot of here) dot.isShared = true;
      dots.push({ position, hand, numbers: [i + 1], event, isSelected, isShared: here.length > 0 });
    }
  });

  const arrows: Arrow[] = [];
  const last: Partial<Record<Hand, Point>> = {};
  for (const action of actions) {
    if (action.start >= to - SAME_TIME) break;
    const { hand } = hands[action.event];
    const before = last[hand];
    if (isInside(action.start) && before && distance(before, action.from) > NEAR) {
      arrows.push({ event: action.event, hand, from: before, to: action.from });
    }
    // 這一拍之前隔太久的，不算從那裡移過來
    const isRecent = isInside(action.start) || from - action.release < RECENT;
    last[hand] = isRecent ? action.to : undefined;
  }

  const tracks = events.flatMap(({ kind, time, slideStart, end, path }, event): Track[] => {
    if (kind !== 'slide') return [];
    const isSliding = slideStart! < to - 0.03 && end! > from + 0.03;
    if (!isInside(time) && !isSliding) return [];
    return [{ event, hand: hands[event].hand, strokes: slideStrokes(path!) }];
  });
  return { dots, arrows, tracks };
}
