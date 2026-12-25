import type { NoteEvent } from './types.ts';

/** 時間差在這以內算同時。偽雙押一組比一組晚 1 毫秒，也算同時 */
export const SAME_TIME = 0.004;

/** 同時的音 */
export interface Step {
  time: number;
  beat: number;
  /** 第幾個 event */
  events: number[];
}

/** 把同時的音放在一起 */
export function toSteps(events: NoteEvent[], keep = (_: NoteEvent) => true): Step[] {
  const steps: Step[] = [];
  events.forEach((event, i) => {
    if (!keep(event)) return;
    const last = steps.at(-1);
    if (last && event.time - last.time < SAME_TIME) last.events.push(i);
    else steps.push({ time: event.time, beat: event.beat, events: [i] });
  });
  return steps;
}
