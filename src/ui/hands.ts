// 使用者改手
import { assignHands } from '../core/hands/assign.ts';
import type { AnalysisResult, Hand, HandHint, NoteEvent } from '../core/types.ts';

/** 使用者指定的手：第幾個 event → 手 */
export type Fixed = ReadonlyMap<number, Hand>;

export const NOT_FIXED: Fixed = new Map();

/** 照指定的重排，沒有指定就是建議的。最慢的譜也只要十幾毫秒，所以不用叫 Worker */
export function arrange({ events, hands }: AnalysisResult, fixed: Fixed): HandHint[] {
  return fixed.size > 0 ? assignHands(events, fixed) : hands;
}

/** 讓第 event 個音用 hand。放著不管就會是這隻手的話，不用指定 */
export function chooseHand(
  chart: AnalysisResult,
  fixed: Fixed,
  event: number,
  hand: Hand,
): Fixed {
  const rest = releaseHand(fixed, event);
  return arrange(chart, rest)[event].hand === hand ? rest : new Map(rest).set(event, hand);
}

/** 還原一個音 */
export function releaseHand(fixed: Fixed, event: number): Fixed {
  return new Map([...fixed].filter(([other]) => other !== event));
}

/** 改了譜面文字之後，指定過的手接到同一個音上，找不到的就放掉 */
export function carryHands(fixed: Fixed, from: NoteEvent[], to: NoteEvent[]): Fixed {
  if (fixed.size === 0) return fixed;
  const places = new Map(to.map((event, i) => [identify(event), i]));
  return new Map(
    [...fixed].flatMap(([event, hand]) => {
      const place = places.get(identify(from[event]));
      return place === undefined ? [] : [[place, hand] as const];
    }),
  );
}

/** 用拍子認，不用時間，這樣改 BPM 也認得出來 */
function identify({ beat, kind, position, path = [] }: NoteEvent): string {
  const track = path.map(({ shape, via = '', to }) => shape + via + to).join('');
  return `${beat.toFixed(3)} ${kind} ${position} ${track}`;
}

/** 多確定：0 是兩手都可以，1 是稍微偏向，2 是很確定。界線沒有給會打的人看過 */
export function certainty({ margin }: HandHint): 0 | 1 | 2 {
  if (margin < 0.3) return 0;
  return margin < 1 ? 1 : 2;
}
