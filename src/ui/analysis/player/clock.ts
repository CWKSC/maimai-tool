// 播到譜面的第幾秒，打擊音什麼時候響。真正的時鐘（秒）由外面給，這裡只算
import { SAME_TIME } from '../../../core/steps.ts';
import type { Section } from '../../../core/types.ts';

export interface Range {
  start: number;
  end: number;
}

/** 從時鐘的 clock 秒開始，由譜面的 time 秒播起 */
export interface Run {
  clock: number;
  time: number;
  /** 幾倍速 */
  rate: number;
  /** 播到 end 就回到 start */
  loop?: Range;
}

/** 最後一個音之後再播多久才停，聽得到最後一聲 */
export const TAIL = 0.3;

/** 一直往前走，不管循環 */
function travel({ clock, time, rate }: Run, at: number): number {
  return time + Math.max(0, at - clock) * rate;
}

/** 時鐘是 at 秒時，播到譜面的第幾秒。循環多走的會留著，不會越差越多 */
export function playedTo(run: Run, at: number): number {
  const time = travel(run, at);
  if (!run.loop || time < run.loop.end) return time;
  const { start, end } = run.loop;
  return start + ((time - end) % (end - start));
}

/**
 * 時鐘的 from 秒到 to 秒之間（不含 to），times 裡的哪些會響，各在時鐘的第幾秒。
 * 接著問下一段，每一聲剛好只會有一次。
 */
export function ticksBetween(times: number[], run: Run, from: number, to: number): number[] {
  const { clock, time, rate, loop } = run;
  if (to <= clock) return [];
  const [first, last] = [travel(run, from), travel(run, to)];
  const ticks: number[] = [];
  /** 譜面的 start 秒到 end 秒，整段晚 shift 秒播 */
  const add = (start: number, end: number, shift: number) => {
    for (const at of times) {
      if (at < start || at >= end || at + shift < first || at + shift >= last) continue;
      ticks.push(clock + (at + shift - time) / rate);
    }
  };
  if (!loop) add(-Infinity, Infinity, 0);
  else {
    const length = loop.end - loop.start;
    add(-Infinity, loop.end, 0);
    for (let lap = Math.max(1, Math.floor((first - loop.end) / length) + 1); ; lap++) {
      const shift = lap * length;
      if (loop.start + shift >= last) break;
      add(loop.start, loop.end, shift);
    }
  }
  return ticks;
}

/** 第 time 秒在第幾段 */
export function sectionAt(sections: Section[], time: number): number {
  return Math.max(0, sections.findLastIndex(({ start }) => start < time + 0.01));
}

/** 循環第 time 秒所在的那一段。音可能比段落的開頭早一點點，所以整段往前挪 */
export function loopAt(sections: Section[], time: number): Range {
  const i = sectionAt(sections, time);
  const { start, end } = sections[i];
  return { start: start - SAME_TIME, end: i === sections.length - 1 ? end + TAIL : end - SAME_TIME };
}
