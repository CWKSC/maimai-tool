import { type Action, toActions } from '../hands/actions.ts';
import { beatAt } from '../tempo.ts';
import type { Chart, HandHint, PatternHit, PatternRule } from '../types.ts';
import { findCrossings, findFarMoves } from './hands.ts';
import { findKeyPatterns } from './keys.ts';
import { findOffsets, findReturns, findStrokes } from './slides.ts';

/** 同一種配置相隔幾拍以內算同一次，留一點誤差 */
const SAME_HIT = 1.01;

/**
 * 有名字的配置出現在哪裡。規則和門檻的由來在 plan.md 的「配置」。
 * 反手和大位移看的是建議的左右手，不是鍵位。
 */
export function findPatterns({ events, tempo }: Chart, hands: HandHint[]): PatternHit[] {
  const riding = new Map<number, number>();
  for (const { event, ride } of hands) if (ride !== undefined) riding.set(event, ride);
  const actions = toActions(events, riding);
  const beat = (time: number) => beatAt(tempo, time);

  const hit = (rule: PatternRule, run: number[], end = events[run.at(-1)!].time): PatternHit => ({
    rule,
    start: events[run[0]].time,
    end,
    events: run,
  });
  /** 音在譜面上的時間，星星是開始滑的時候。動作自己的 start 含了可以晚一點的寬限 */
  const timesOf = (run: number[]) => run.map((i) => events[i].slideStart ?? events[i].time);
  const byHand = (rule: PatternRule, actions: Action[]): PatternHit => {
    const run = actions.map(({ event }) => event).sort((a, b) => a - b);
    const times = timesOf(run);
    return { rule, start: Math.min(...times), end: Math.max(...times), events: run };
  };
  const countTimes = (found: PatternHit) => new Set(timesOf(found.events)).size;

  const { jacks, trills, sweeps, scatters } = findKeyPatterns(events);
  return [
    ...merge([
      ...jacks.map((run) => hit('縱連', run)),
      ...trills.map((run) => hit('交互', run)),
      ...sweeps.map((run) => hit(run.length < 8 ? '掃鍵' : '轉圈', run)),
      ...scatters.map((run) => hit('散打', run)),
      ...findFarMoves(actions, hands).map((run) => byHand('大位移', run)),
      ...findOffsets(events).map((run) => hit('錯位', run, events[run[0]].slideStart)),
      ...findStrokes(events).map((run) => hit('一筆畫', run, events[run.at(-1)!].end)),
    ], beat),
    // 這兩種要連續幾下才算，所以先合併再數。同時的只算一下
    ...merge(findCrossings(actions, hands).map((action) => byHand('反手', [action])), beat)
      .filter((found) => countTimes(found) >= 2),
    ...merge(findReturns(events).map((i) => hit('海底譚', [i])), beat)
      .filter((found) => countTimes(found) >= 5),
  ].sort((a, b) => a.start - b.start);
}

/** 把相隔不遠的同一種配置併成一次 */
function merge(hits: PatternHit[], beat: (time: number) => number): PatternHit[] {
  const merged: PatternHit[] = [];
  const last = new Map<PatternRule, PatternHit>();
  for (const hit of hits.toSorted((a, b) => a.start - b.start)) {
    const before = last.get(hit.rule);
    if (before && beat(hit.start) - beat(before.end) <= SAME_HIT) {
      before.end = Math.max(before.end, hit.end);
      before.events = [...new Set([...before.events, ...hit.events])].sort((a, b) => a - b);
    } else {
      merged.push(hit);
      last.set(hit.rule, hit);
    }
  }
  return merged;
}
