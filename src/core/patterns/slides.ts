import type { NoteEvent } from '../types.ts';

/** 上一顆滑完到下一顆開始滑，最多差幾秒 */
const STROKE_GAP = 0.12;
/** 離星星的頭或開始滑的時間這麼近，算同時 */
const EDGE = 0.01;

/** 錯位：星星的頭按下去、還沒開始滑的時候，插進 2 個以上時間點的按鍵 */
export function findOffsets(events: NoteEvent[]): number[][] {
  return events.flatMap(({ kind, time, slideStart }, slide) => {
    if (kind !== 'slide') return [];
    const inside = events.flatMap((event, i) =>
      isPress(event) && event.time > time + EDGE && event.time < slideStart! - EDGE ? [i] : [],
    );
    const times = inside.map((i) => events[i].time);
    return times.at(-1)! - times[0] > EDGE ? [[slide, ...inside]] : [];
  });
}

/** 一筆畫：4 顆以上的星星，每顆都從上一顆的終點接著滑。連著寫的（1-4-7）每段算一顆 */
export function findStrokes(events: NoteEvent[]): number[][] {
  const chains: number[][] = [];
  events
    .flatMap(({ kind }, i) => (kind === 'slide' ? [i] : []))
    .sort((a, b) => events[a].slideStart! - events[b].slideStart!)
    .forEach((i) => {
      const { position, slideStart } = events[i];
      const chain = chains.find((slides) => {
        const { path, end } = events[slides.at(-1)!];
        return (
          String(path!.at(-1)!.to) === position && Math.abs(slideStart! - end!) < STROKE_GAP
        );
      });
      if (chain) chain.push(i);
      else chains.push([i]);
    });
  return chains.filter((slides) => slides.flatMap((i) => events[i].path!).length >= 4);
}

/**
 * 海底譚的一下：星星開始滑的那一刻，有音打在它的起手位置，滑的手得先讓開。
 * 誤差在等待時間的 1/4 以內。
 */
export function findReturns(events: NoteEvent[]): number[] {
  const slides = events.filter(({ kind }) => kind === 'slide');
  return events.flatMap((event, i) => {
    const hit = slides.some(({ position, time, slideStart }) => {
      if (position !== event.position || event.time <= time + EDGE) return false;
      return Math.abs(event.time - slideStart!) <= (slideStart! - time) / 4;
    });
    return isPress(event) && hit ? [i] : [];
  });
}

function isPress({ kind }: NoteEvent): boolean {
  return kind === 'tap' || kind === 'hold';
}
