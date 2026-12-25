import type { Hand } from '../types.ts';
import type { Action } from './actions.ts';
import { stepCost } from './cost.ts';

/** 每步保留幾個狀態。101 張測試譜和保留 600 個比，成本和信心都一樣 */
const BEAM = 32;

export interface Choice {
  hand: Hand;
  /** 換手（其餘重排）會多花多少成本。指定了手就沒得換，是 Infinity */
  margin: number;
}

/** 兩隻手各自的最後一個動作，-1 是還沒動過 */
interface State {
  L: number;
  R: number;
  /** 走到這裡最少要多少成本 */
  cost: number;
  /** 從這裡走到最後，最少還要多少 */
  rest: number;
  /** 下一個動作可以用哪隻手 */
  steps: Step[];
}

interface Step {
  hand: Hand;
  cost: number;
  to: State;
}

/**
 * 每個動作用哪隻手，讓整張譜的成本最低。fixed 是指定的手：第幾個 event → 手。
 *
 * 一次決定一個動作。先往前算「走到這裡最少多少」，再往後算「之後最少多少」，
 * 兩個相加就知道每個動作用左手、用右手各要多少，不用真的逐個換手重排。
 */
export function solve(actions: Action[], fixed: ReadonlyMap<number, Hand> = new Map()): Choice[] {
  const start: State = { L: -1, R: -1, cost: 0, rest: Infinity, steps: [] };
  const layers = [[start]];
  actions.forEach((_, i) => layers.push(advance(layers[i], actions, i, fixed)));

  for (const state of layers[actions.length]) state.rest = 0;
  const costs = actions.map(() => ({ L: Infinity, R: Infinity }));
  for (let i = actions.length - 1; i >= 0; i--) {
    for (const state of layers[i]) {
      for (const { hand, cost, to } of state.steps) {
        const rest = cost + to.rest;
        state.rest = Math.min(state.rest, rest);
        costs[i][hand] = Math.min(costs[i][hand], state.cost + rest);
      }
    }
  }

  // 從頭走成本最低的路。不能每個動作各選便宜的手：兩手一樣好的時候，會湊不成一條路
  let state = start;
  return costs.map(({ L, R }) => {
    const best = state.steps.reduce((a, b) => (b.cost + b.to.rest < a.cost + a.to.rest ? b : a));
    state = best.to;
    return { hand: best.hand, margin: Math.abs(L - R) };
  });
}

/** 做完第 i 個動作後的狀態 */
function advance(
  states: State[],
  actions: Action[],
  i: number,
  fixed: ReadonlyMap<number, Hand>,
): State[] {
  const only = fixed.get(actions[i].event);
  /** 這一步用左手的狀態只差在右手，用右手的只差在左手 */
  const reached = { L: new Map<number, State>(), R: new Map<number, State>() };
  for (const state of states) {
    for (const hand of only ? [only] : (['L', 'R'] as const)) {
      const other = state[hand === 'L' ? 'R' : 'L'];
      const cost = stepCost(actions[i], hand, actions[state[hand]], actions[other]);
      let to = reached[hand].get(other);
      if (!to) {
        to = { L: i, R: i, cost: Infinity, rest: Infinity, steps: [] };
        to[hand === 'L' ? 'R' : 'L'] = other;
        reached[hand].set(other, to);
      }
      to.cost = Math.min(to.cost, state.cost + cost);
      state.steps.push({ hand, cost, to });
    }
  }
  // 沒留下來的狀態 rest 一直是 Infinity，走過去的路自然不會被選
  return [...reached.L.values(), ...reached.R.values()]
    .sort((a, b) => a.cost - b.cost)
    .slice(0, BEAM);
}
