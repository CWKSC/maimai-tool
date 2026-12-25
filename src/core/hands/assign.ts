import type { Hand, HandHint, NoteEvent } from '../types.ts';
import { type Action, toActions } from './actions.ts';
import { crossedBy, IMPOSSIBLE, stepCost } from './cost.ts';
import { findRides } from './rides.ts';
import { solve } from './solve.ts';

/** 越過另一手多遠才標成交叉 */
const CROSSING = 0.3;

/**
 * 每個音建議用哪隻手。fixed 是使用者指定的手（第幾個 event → 手），其餘跟著重排；
 * 順便按到的觸碰（ride）要指定的是它跟著的那顆星星。
 */
export function assignHands(
  events: NoteEvent[],
  fixed: ReadonlyMap<number, Hand> = new Map(),
): HandHint[] {
  const riding = findRides(events);
  const actions = toActions(events, riding);
  const last: Partial<Record<Hand, Action>> = {};
  const hints: HandHint[] = [];
  solve(actions, fixed).forEach(({ hand, margin }, i) => {
    const action = actions[i];
    const other = last[hand === 'L' ? 'R' : 'L'];
    hints[action.event] = {
      event: action.event,
      hand,
      margin,
      crossing: crossedBy(action, hand, other) > CROSSING,
      impossible: stepCost(action, hand, last[hand], other) >= IMPOSSIBLE,
    };
    last[hand] = action;
  });
  for (const [event, slide] of riding) {
    const { hand, margin } = hints[slide];
    hints[event] = { event, hand, margin, crossing: false, impossible: false, ride: slide };
  }
  return hints;
}
