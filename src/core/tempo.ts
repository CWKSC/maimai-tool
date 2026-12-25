import type { TempoChange } from './types.ts';

/** 第 beat 拍是第幾秒 */
export function timeAt(tempo: TempoChange[], beat: number): number {
  const { time, beat: from, bpm } = tempo.findLast((change) => change.beat <= beat) ?? tempo[0];
  return time + ((beat - from) * 60) / bpm;
}

/** 第 time 秒是第幾拍 */
export function beatAt(tempo: TempoChange[], time: number): number {
  const { time: from, beat, bpm } = tempo.findLast((change) => change.time <= time) ?? tempo[0];
  return beat + ((time - from) * bpm) / 60;
}

/** 一小節當成 4 拍 */
export const BAR = 4;

/**
 * 小節線的時間，從 from 所在的那一小節開始，到不早於 to 的那一條為止。
 * 每小節至少 shortest 秒，BPM 特別快時就把好幾小節併成一小節。
 */
export function barLines(
  tempo: TempoChange[],
  from: number,
  to: number,
  shortest: number,
): number[] {
  let beat = Math.floor(beatAt(tempo, from + 1e-6) / BAR) * BAR;
  const lines = [timeAt(tempo, beat)];
  do {
    const enough = Math.ceil(beatAt(tempo, lines.at(-1)! + shortest - 1e-6) / BAR) * BAR;
    beat = Math.max(beat + BAR, enough);
    lines.push(timeAt(tempo, beat));
  } while (lines.at(-1)! < to);
  return lines;
}
