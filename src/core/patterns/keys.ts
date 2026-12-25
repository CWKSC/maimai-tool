import { type Step, toSteps } from '../steps.ts';
import type { NoteEvent } from '../types.ts';

/** 間隔最多幾拍，留一點誤差 */
const HALF_BEAT = 0.51;
const THIRD_BEAT = 0.34;

/** 每秒至少幾個音才算夠密 */
const TRILL_RATE = 9;
const SWEEP_RATE = 10;
const SCATTER_RATE = 11;

/** 一步按了哪些鍵 */
interface KeyStep extends Step {
  /** 鍵 → 第幾個 event */
  keys: Map<number, number>;
  /** 只按一個鍵、沒有別的音，才有 */
  only?: number;
}

/** 從鍵位就看得出來的配置，每一次是一串 event */
export function findKeyPatterns(events: NoteEvent[]) {
  const steps = toKeySteps(events);
  const dense = (runs: number[][], perSecond: number) =>
    runs.flatMap((run) => denseParts(run, events, perSecond));

  const jacks = findChains(steps, 0).filter((run) => run.length >= 3);
  const moves = [1, -1].flatMap((turn) => findChains(steps, turn));
  const sweeps = dense(moves, SWEEP_RATE);
  const trills = dense(
    findRuns(steps, HALF_BEAT, (key, before, twoBefore) => {
      return key !== before && (twoBefore === undefined || key === twoBefore);
    }),
    TRILL_RATE,
  );

  // 散打是剩下的：已經有名字的不算，大半是 3 個音的短掃也不算
  const named = new Set([...jacks, ...sweeps, ...trills].flat());
  const swept = new Set(moves.filter((run) => run.length >= 3).flat());
  const rest = steps.map((step) =>
    step.only && named.has(step.keys.get(step.only)!) ? { ...step, only: undefined } : step,
  );
  const scatters = dense(
    findRuns(rest, THIRD_BEAT, (key, before) => key !== before),
    SCATTER_RATE,
  ).filter(
    (run) =>
      new Set(run.map((i) => events[i].position)).size >= 4 &&
      run.filter((i) => swept.has(i)).length <= run.length / 2,
  );

  return { jacks, sweeps, trills, scatters };
}

/**
 * 一串裡夠快的幾段：每連續 4 個音的平均要到這個速度。
 * 不能看整串的平均，前後黏著慢的音就會整串漏掉；也不能要求每一步，有節奏的會漏掉。
 */
function denseParts(run: number[], events: NoteEvent[], perSecond: number): number[][] {
  const parts: number[][] = [];
  let end = 0;
  for (let i = 3; i < run.length; i++) {
    if (events[run[i]].time - events[run[i - 3]].time > 3 / perSecond + 0.001) continue;
    // 和上一段重疊就接下去
    if (parts.length > 0 && end > i - 3) parts.at(-1)!.push(...run.slice(end + 1, i + 1));
    else parts.push(run.slice(i - 3, i + 1));
    end = i;
  }
  return parts;
}

/** 相鄰鍵同方向 3 音以上、每步 0.25 秒以內的音，比有名字的掃鍵寬。給難度分數用 */
export function findSwept(events: NoteEvent[]): Set<number> {
  const steps = toKeySteps(events);
  const isNear = (before: Step, step: Step) => step.time - before.time <= 0.25;
  const runs = [1, -1].flatMap((turn) => findChains(steps, turn, isNear));
  return new Set(runs.filter((run) => run.length >= 3).flat());
}

/** 按鍵的步。觸碰也算一步，中間夾了觸碰就不是連續按鍵 */
function toKeySteps(events: NoteEvent[]): KeyStep[] {
  return toSteps(events, ({ kind }) => kind !== 'slide').map((step) => {
    const keys = new Map<number, number>();
    for (const i of step.events) {
      const { kind, position } = events[i];
      if (kind === 'tap' || kind === 'hold') keys.set(Number(position), i);
    }
    const [only] = keys.keys();
    return { ...step, keys, only: step.events.length === 1 ? only : undefined };
  });
}

/** 每一步都有一個鍵，在前一步某個鍵順時針 turn 格的位置。同時有別的音也可以 */
function findChains(steps: KeyStep[], turn: number, isNear = isWithinHalfBeat): number[][] {
  const chains: number[][] = [];
  /** 前一步的鍵 → 到那裡為止的一串 */
  let open = new Map<number, number[]>();
  steps.forEach((step, i) => {
    if (i > 0 && !isNear(steps[i - 1], step)) open = new Map();
    const next = new Map<number, number[]>();
    for (const [key, event] of step.keys) {
      const chain = open.get(((key - turn + 7) % 8) + 1) ?? [];
      if (chain.length === 0) chains.push(chain);
      chain.push(event);
      next.set(key, chain);
    }
    open = next;
  });
  return chains;
}

function isWithinHalfBeat(before: Step, step: Step): boolean {
  return step.beat - before.beat <= HALF_BEAT;
}

/** 每一步都只按一個鍵、而且符合 follows 的一串，越長越好 */
function findRuns(
  steps: KeyStep[],
  gap: number,
  follows: (key: number, before: number, twoBefore?: number) => boolean,
): number[][] {
  const runs: KeyStep[][] = [];
  let run: KeyStep[] = [];
  for (const step of steps) {
    if (!step.only) {
      run = [];
      continue;
    }
    const [twoBefore, before] = [run.at(-2), run.at(-1)];
    if (before && step.beat - before.beat > gap) run = [];
    else if (before && !follows(step.only, before.only!, twoBefore?.only)) {
      // 上一串的最後一個，也可以是下一串的第一個
      run = follows(step.only, before.only!) ? [before] : [];
    }
    if (run.length < 2) runs.push(run);
    run.push(step);
  }
  return runs.map((steps) => steps.flatMap(({ events }) => events));
}
