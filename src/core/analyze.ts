import { assignHands } from './hands/assign.ts';
import { measureLoad } from './load/measure.ts';
import { findPatterns } from './patterns/find.ts';
import { findMotifs } from './patterns/motifs.ts';
import { parseCharts } from './simai/parse.ts';
import type { AnalysisResult, Chart } from './types.ts';

/** 整份文字裡的每張譜，從解析算到分段。裡面沒有譜就是空的 */
export function analyzeCharts(source: string): AnalysisResult[] {
  return parseCharts(source).map(analyzeChart);
}

function analyzeChart(chart: Chart): AnalysisResult {
  const hands = assignHands(chart.events);
  const patterns = findPatterns(chart, hands);
  const motifs = findMotifs(chart);
  return { ...chart, hands, patterns, motifs, ...measureLoad(chart, hands, patterns) };
}
