import { type Action, actionsOf } from '../hands/actions.ts';
import { crossingCost, moveCost } from '../hands/cost.ts';
import { isBeside } from '../hands/sweeps.ts';
import { findSwept } from '../patterns/keys.ts';
import { SAME_TIME } from '../steps.ts';
import type { Dimension, Hand, HandHint, NoteEvent } from '../types.ts';

export const DIMENSIONS: Dimension[] = [
  'density',
  'movement',
  'jack',
  'crossing',
  'slide',
  'sweep',
];

/** 移動和連打，一個動作最多貢獻多少 */
const MOST = 2;

/** 一個動作在六個面向各貢獻多少，由來在 plan.md 的「難度分數和時間軸」 */
export interface Load {
  time: number;
  parts: Record<Dimension, number>;
}

/** 每個動作的負荷。hands 要用建議的，不要用使用者改過的，譜之間才能比 */
export function toLoads(events: NoteEvent[], hands: HandHint[]): Load[] {
  const swept = findSwept(events);
  const slides = events.filter(({ kind }) => kind === 'slide');
  const last: Partial<Record<Hand, Action>> = {};
  return actionsOf(events, hands).map((action) => {
    const { hand } = hands[action.event];
    const { kind, time, slideStart = time } = events[action.event];
    const own = last[hand];
    const other = last[hand === 'L' ? 'R' : 'L'];
    last[hand] = action;
    // 同時按兩個不算移動，也不算連打
    const before = own && action.start - own.start >= SAME_TIME ? own : undefined;
    const isAmongSlides = slides.some((slide) => time > slide.time + 0.01 && time < slide.end!);
    return {
      time: slideStart,
      parts: {
        density: 1,
        movement: before ? Math.min(MOST, moveCost(action, before)) : 0,
        jack: before ? jackLoad(action, before) : 0,
        crossing: crossingCost(action, hand, other),
        slide: kind === 'slide' || isAmongSlides ? 1 : 0,
        sweep: swept.has(action.event) ? 1 : 0,
      },
    };
  });
}

/** 同一手 0.22 秒內重擊。順手帶到旁邊的不算 */
function jackLoad(action: Action, own: Action): number {
  const gap = action.start - own.start;
  if (gap >= 0.22 || isBeside(own, action)) return 0;
  return Math.min(MOST, Math.max(0, 0.2 / gap - 1) + 0.12);
}
