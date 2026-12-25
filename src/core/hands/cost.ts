import { distance } from '../geometry.ts';
import { SAME_TIME } from '../steps.ts';
import type { Hand } from '../types.ts';
import type { Action } from './actions.ts';
import { isBeside, REACH } from './sweeps.ts';

/**
 * 做不到的動作。比整張譜的成本加起來還大（測試譜最多約 2,300），
 * 所以會先比做不到的有幾個，再比成本。
 */
export const IMPOSSIBLE = 1e4;

/** 一手同時按兩個 */
const COVER = 2.5;

/** 每秒移動多遠以內是輕鬆的，外圈半徑是 1。一路掃過去不用停，可以快一倍 */
const EASY_SPEED = 9;
const EASY_SWEEP = 18;
const MOVE = 0.55;
const RUSH = 2.2;
/** 前一個動作結束到這個動作，最少當成有這麼多時間。順手帶到旁邊的觸碰可以更慢 */
const LEAST_GAP = 0.03;
const LEAST_TOUCH_GAP = 0.09;

/** 比這短的間隔，同一手重擊會累 */
const JACK_GAP = 0.2;
const JACK = 0.9;

const WRONG_SIDE = 0.35;
const CROSS = 1.1;
/** 另一手放開後多久內，還會擋到 */
const IN_THE_WAY = 0.35;

/** 讓 hand 做 action 的成本。own 是這隻手的前一個動作，other 是另一手的 */
export function stepCost(
  action: Action,
  hand: Hand,
  own: Action | undefined,
  other: Action | undefined,
): number {
  const cost = crossingCost(action, hand, other);
  if (!own) return cost;

  const isFar = distance(own.to, action.from) > REACH;
  const gap = action.start - own.start;
  if (gap < SAME_TIME) return cost + (isFar ? IMPOSSIBLE : COVER);

  // 手還沒空下來。只有星星可以提早一點離開，去按旁邊的
  const isHeld = action.start - own.release < -0.02;
  const held = isHeld ? (isFar || own.kind !== 'slide' ? IMPOSSIBLE : 1) : 0;
  const jack = isBeside(own, action) ? 0 : jackCost(gap);
  return cost + held + moveCost(action, own) + jack;
}

/** 站錯邊和兩手交叉 */
export function crossingCost(action: Action, hand: Hand, other: Action | undefined): number {
  const wrongSide = Math.max(0, hand === 'L' ? action.from[0] : -action.from[0]);
  return WRONG_SIDE * wrongSide + CROSS * crossedBy(action, hand, other);
}

/** 從這隻手的前一個動作移過來 */
export function moveCost(action: Action, own: Action): number {
  const apart = distance(own.to, action.from);
  const gap = action.start - own.start;
  if (action.sweptFrom.has(own)) return effortCost(apart / gap / EASY_SWEEP);
  if (isBeside(own, action)) {
    const least = own.kind === 'tap' && action.kind === 'tap' ? LEAST_GAP : LEAST_TOUCH_GAP;
    return effortCost(apart / Math.max(gap, least) / EASY_SPEED);
  }
  return effortCost(apart / Math.max(action.start - own.release, LEAST_GAP) / EASY_SPEED);
}

/** 這隻手越過另一手多遠，沒有交叉是 0 */
export function crossedBy(action: Action, hand: Hand, other: Action | undefined): number {
  if (!other || other.release <= action.start - IN_THE_WAY) return 0;
  const beyond = action.from[0] - other.to[0];
  return Math.max(0, hand === 'L' ? beyond : -beyond);
}

/** effort 是速度除以輕鬆的速度，超過 1 就很吃力 */
function effortCost(effort: number): number {
  return MOVE * Math.min(effort, 1) ** 2 + RUSH * Math.max(0, effort - 1);
}

function jackCost(gap: number): number {
  if (gap >= 0.22) return 0;
  return JACK * Math.max(0, JACK_GAP / gap - 1) ** 1.5 + (gap < 0.18 ? 0.12 : 0);
}
