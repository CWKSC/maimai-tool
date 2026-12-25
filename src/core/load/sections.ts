import { barLines } from '../tempo.ts';
import type { Chart, PatternHit, PatternRule, Section } from '../types.ts';
import { type Curve, HOP, mean, to100 } from './curve.ts';
import { cut } from './cut.ts';
import { findSame } from './same.ts';

/** 一段最少幾秒 */
const SHORTEST = 3;
/** 每段列出最主要的幾種配置 */
const MAIN = 3;

/** 一小節：第幾秒到第幾秒、從第幾點開始 */
interface Bar {
  time: number;
  stop: number;
  point: number;
}

/** 把譜切成難度不同的幾段，切在小節線上 */
export function findSections(chart: Chart, curve: Curve, patterns: PatternHit[]): Section[] {
  const { events, tempo, end } = chart;
  if (events.length === 0) return [];
  const loads = curve.total.slice(curve.first, curve.last + 1);
  const average = (from: number, to: number) => to100(mean(loads.slice(from, to)));

  const lines = barLines(tempo, events[0].time, end, HOP);
  const bars: Bar[] = lines
    .slice(1)
    .map((stop, i) => ({
      time: lines[i],
      stop,
      // 第一小節可能比第一個音早，從第一點算起
      point: i > 0 ? Math.ceil(lines[i] / HOP - 1e-6) - curve.first : 0,
    }))
    .filter(({ point }) => point < loads.length);
  const marks = [...bars, { time: end, point: loads.length }];

  const starts = cut(loads.map(to100), marks, SHORTEST);
  const sections = starts.map((start, i): Section => {
    const stop = starts[i + 1] ?? bars.length;
    const [from, to] = [marks[start], marks[stop]];
    const score = average(from.point, to.point);
    const before = i > 0 ? average(marks[starts[i - 1]].point, from.point) : score;
    return {
      start: from.time,
      end: to.time,
      score,
      change: score - before,
      patterns: mainPatterns(patterns, from.time, to.time),
      hardest: hardestBar(curve, bars.slice(start, stop)),
    };
  });
  const same = findSame(chart, sections);
  return sections.map((section, i) => (same[i] ? { ...section, sameAs: same[i] } : section));
}

/** 每秒負荷最高的一小節。要用還沒散開的負荷，不然前一段會滲過來，常常選到第一小節 */
function hardestBar({ actions }: Curve, bars: Bar[]): number {
  const perSecond = bars.map(({ time, stop }) => {
    const own = actions.filter((action) => action.time >= time - 1e-6 && action.time < stop - 1e-6);
    return own.reduce((sum, { load }) => sum + load, 0) / (stop - time);
  });
  return bars[perSecond.indexOf(Math.max(...perSecond))].time;
}

/** 這段時間裡占最久的幾種配置 */
function mainPatterns(patterns: PatternHit[], start: number, end: number): PatternRule[] {
  const seconds = new Map<PatternRule, number>();
  for (const hit of patterns) {
    const overlap = Math.min(end, hit.end) - Math.max(start, hit.start);
    if (overlap > 0) seconds.set(hit.rule, (seconds.get(hit.rule) ?? 0) + overlap);
  }
  return [...seconds]
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAIN)
    .map(([rule]) => rule);
}
