import type { AnalysisResult, Chart, HandHint, PatternHit } from '../types.ts';
import { toCurve, toScore, toTimeline } from './curve.ts';
import { toLoads } from './loads.ts';
import reference from './reference.json' with { type: 'json' };
import { findSections } from './sections.ts';

/** 難度：時間軸、整張的分數、分段。hands 要用建議的，不要用使用者改過的，譜之間才能比 */
export function measureLoad(
  chart: Chart,
  hands: HandHint[],
  patterns: PatternHit[],
): Pick<AnalysisResult, 'timeline' | 'score' | 'sections'> {
  const curve = toCurve(chart, toLoads(chart.events, hands), reference);
  return {
    timeline: toTimeline(curve),
    score: toScore(curve),
    sections: findSections(chart, curve, patterns),
  };
}
