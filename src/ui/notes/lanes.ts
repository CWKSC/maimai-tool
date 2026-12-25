// 展開圖的座標：把圓盤攤平，橫的是八個鍵，直的是時間
import type { Action } from '../../core/hands/actions.ts';
import { rimDirection } from '../../core/slide-path.ts';
import { SAME_TIME } from '../../core/steps.ts';
import type { Hand, HandHint, NoteEvent, PathStep } from '../../core/types.ts';

/** 每一格是哪個鍵。中線在 8 和 1 之間，左邊四格就是左手側 */
export const LANES = [5, 6, 7, 8, 1, 2, 3, 4];

/** 第幾格：0 是最左邊的線，8 是最右邊的線，鍵在格子中間 */
export function laneOf(position: string, hand: Hand): number {
  if (position === 'C') return 4;
  const lane = LANES.indexOf(Number(position.at(-1)));
  if (!/^[DE]/.test(position)) return lane + 0.5;
  // D、E 在兩個鍵中間。5 號的在正下方，攤平後左右兩邊都是，畫在手的那一邊
  return lane === 0 && hand === 'R' ? 8 : lane;
}

/** 畫在什麼時間：星星的軌道是開始滑的時候，其他是按下去的時候 */
export function momentOf({ time, slideStart = time }: NoteEvent): number {
  return slideStart;
}

/** 星星的一筆，一串點：第幾格、滑到幾成 */
export type Route = [lane: number, share: number][];

/**
 * 星星在展開圖上怎麼走，每一段都當成花一樣久。扇形有三筆，其他只有一筆。
 * 沿外圈滑過正下方的會走到 0–8 外面，左右各移 8 格再畫一次，就會從另一邊出來。
 */
export function routesOf(path: PathStep[]): Route[] {
  const main: Route = [[keyLane(path[0].from), 0]];
  const sides: Route[] = [];
  path.forEach(({ shape, from, via, to }, i) => {
    const [start, before] = main.at(-1)!;
    const after = (i + 1) / path.length;
    // 前面已經滑過正下方的話，後面都要跟著移
    const shift = start - keyLane(from);
    let end = keyLane(to) + shift;
    if (shape === '<' || shape === '>' || shape === '^') {
      const direction = rimDirection(shape, from, to);
      end = start + direction * (((to - from) * direction + 8) % 8 || 8);
    }
    if (shape === 'w') {
      for (const side of [end - 1, end + 1]) sides.push([[start, before], [side, after]]);
    }
    if (via !== undefined) main.push([keyLane(via) + shift, (before + after) / 2]);
    main.push([end, after]);
  });
  return [main, ...sides];
}

function keyLane(key: number): number {
  return laneOf(String(key), 'L');
}

/** 隔這麼久以上（秒），就不算從上一個音移過來 */
export const RECENT = 1.2;

type Place = [lane: number, time: number];

/** 一隻手從上一個動作移到第 event 個音 */
export interface Move {
  event: number;
  hand: Hand;
  from: Place;
  to: Place;
}

export function movesOf(events: NoteEvent[], hands: HandHint[], actions: Action[]): Move[] {
  const last: Partial<Record<Hand, Place>> = {};
  return actions.flatMap(({ event, start, release }): Move[] => {
    const { hand } = hands[event];
    const { position, path } = events[event];
    const from = last[hand];
    last[hand] = [laneOf(path ? String(path.at(-1)!.to) : position, hand), release];
    if (!from || start - from[1] < SAME_TIME || start - from[1] > RECENT) return [];
    return [{ event, hand, from, to: [laneOf(position, hand), start] }];
  });
}
