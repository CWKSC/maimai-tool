// 使用者在清單裡點了一種配置，要在時間軸和展開圖上標出哪些地方
import { SAME_TIME } from '../../core/steps.ts';
import type { AnalysisResult, PatternRule } from '../../core/types.ts';

/** 一種有名字的配置，或是第幾個重複的配置 */
export type Picked = { rule: PatternRule } | { motif: number };

export function isSamePick(a: Picked | undefined, b: Picked): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function placesOf({ patterns, motifs }: AnalysisResult, picked: Picked) {
  if ('motif' in picked) return motifs[picked.motif].places;
  return patterns.filter(({ rule }) => rule === picked.rule);
}

/** 第幾個 event */
export function eventsOf(chart: AnalysisResult, picked: Picked): Set<number> {
  if ('rule' in picked) {
    const hits = chart.patterns.filter(({ rule }) => rule === picked.rule);
    return new Set(hits.flatMap(({ events }) => events));
  }
  const places = placesOf(chart, picked);
  const isInside = (time: number) => {
    return places.some(({ start, end }) => time > start - SAME_TIME && time < end + SAME_TIME);
  };
  return new Set(chart.events.flatMap(({ time }, i) => (isInside(time) ? [i] : [])));
}
