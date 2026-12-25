import type { TempoChange } from './types.ts';

/** 第 time 秒是第幾拍 */
export function beatAt(tempo: TempoChange[], time: number): number {
  const { time: from, beat, bpm } = tempo.findLast((change) => change.time <= time) ?? tempo[0];
  return beat + ((time - from) * bpm) / 60;
}
