import { distance } from '../geometry.ts';
import type { Action } from '../hands/actions.ts';
import type { HandHint } from '../types.ts';

/** 跨 3 鍵以上（剛好 3 鍵是 1.85） */
const FAR = 1.8;
/** 手放開後多久內就要到。這時移動得比左右手成本裡「輕鬆的速度」還快 */
const FAR_WITHIN = 0.2;

/** 換手的成本低於這個，是兩手都可以，不算非交叉不可 */
const FREE_TO_SWAP = 0.3;

/** 大位移：同一手連續 2 次以上跨 3 鍵以上。左右手各在原地輪流按的不算 */
export function findFarMoves(actions: Action[], hands: HandHint[]): Action[][] {
  return (['L', 'R'] as const).flatMap((hand) => {
    const own = actions.filter(({ event }) => hands[event].hand === hand);
    const runs: Action[][] = [];
    own.forEach((action, i) => {
      const before = own[i - 1];
      const far =
        before &&
        action.start > before.start &&
        action.start - before.release <= FAR_WITHIN &&
        distance(before.to, action.from) > FAR;
      if (far) runs.at(-1)!.push(action);
      else runs.push([action]);
    });
    return runs.filter((run) => run.length >= 3);
  });
}

/** 反手：非交叉不可的動作 */
export function findCrossings(actions: Action[], hands: HandHint[]): Action[] {
  return actions.filter(({ event }) => {
    const { crossing, margin } = hands[event];
    return crossing && margin >= FREE_TO_SWAP;
  });
}
