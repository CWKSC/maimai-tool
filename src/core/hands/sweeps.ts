import { distance } from '../geometry.ts';
import type { Action } from './actions.ts';

/** 這個距離以內，一手可以同時按到（相鄰的鍵差 0.77） */
export const REACH = 0.8;
/** 按完一個，多久以內按旁邊的算順手帶過去 */
const SWEEP_GAP = 0.25;

/**
 * 找出一手掃過去的地方，填到 sweptFrom：連續 3 個以上的單點，每一步都到旁邊的位置，
 * 而且一路往前。只有兩個、或是來回交替的不算。
 */
export function findSweeps(actions: Action[]): void {
  /** 每個動作可以從哪些動作走過來 */
  const before: Action[][] = actions.map(() => []);
  actions.forEach((c, i) => {
    for (let j = i - 1; j >= 0 && c.start - actions[j].start < SWEEP_GAP; j--) {
      const b = actions[j];
      if (b.start === c.start || !isBeside(b, c)) continue;
      before[i].push(b);
      for (const a of before[j]) {
        if (!isForward(a, b, c)) continue;
        b.sweptFrom.add(a);
        c.sweptFrom.add(b);
      }
    }
  });
}

/** 按完 a 順手帶到旁邊的 b。觸碰可以靠得很近，但同一個位置不算 */
export function isBeside(a: Action, b: Action): boolean {
  if (!isQuick(a) || !isQuick(b) || b.start - a.start >= SWEEP_GAP) return false;
  const apart = distance(a.from, b.from);
  return apart > 0 && apart < REACH;
}

function isQuick({ kind }: Action): boolean {
  return kind === 'tap' || kind === 'touch';
}

/** a 到 b 再到 c，沒有往回走 */
function isForward(a: Action, b: Action, c: Action): boolean {
  const x = (b.from[0] - a.from[0]) * (c.from[0] - b.from[0]);
  const y = (b.from[1] - a.from[1]) * (c.from[1] - b.from[1]);
  return x + y > 0.01;
}
