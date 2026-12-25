import type { Chart, Dimension, Score, Timeline } from '../types.ts';
import { DIMENSIONS, type Load } from './loads.ts';

/** 時間軸每幾秒一點 */
export const HOP = 0.5;
/** 一個動作的負荷散到前後幾秒，越近越多 */
const SPREAD = 2;

/** 參考譜的中位數：每個面向每秒的負荷，和各除以中位數、等權平均後的總負荷 */
export interface Reference {
  parts: Record<Dimension, number>;
  total: number;
}

/** 負荷曲線，每 HOP 秒一點，1 是參考譜的中位數 */
export interface Curve {
  /** 第一個音和最後一個音在第幾點。平均只算這中間，前後的空白不算 */
  first: number;
  last: number;
  total: number[];
  parts: Record<Dimension, number[]>;
  /** 每個動作的總負荷，還沒散開 */
  actions: { time: number; load: number }[];
}

export function toCurve({ events, end }: Chart, loads: Load[], reference: Reference): Curve {
  const lastEnd = events.reduce((last, event) => Math.max(last, event.end ?? event.time), 0);
  const first = Math.floor((events[0]?.time ?? 0) / HOP);
  const last = Math.ceil(lastEnd / HOP);
  const length = Math.max(last, Math.ceil(end / HOP)) + 1;
  const parts = byDimension(() => new Array<number>(length).fill(0));
  const total = new Array<number>(length).fill(0);
  const actions = loads.map(({ time, parts: own }) => {
    const load = byDimension((dimension) => own[dimension] / reference.parts[dimension]);
    const all = mean(DIMENSIONS.map((dimension) => load[dimension])) / reference.total;
    for (const [point, weight] of spread(time / HOP, first, last)) {
      total[point] += (all * weight) / HOP;
      for (const dimension of DIMENSIONS) parts[dimension][point] += (load[dimension] * weight) / HOP;
    }
    return { time, load: all };
  });
  return { first, last, total, parts, actions };
}

export function toTimeline({ total, parts }: Curve): Timeline {
  return {
    hop: HOP,
    total: total.map(to100),
    parts: byDimension((dimension) => parts[dimension].map(to100)),
  };
}

/** 整張的分數是曲線的平均，尖峰是第 90 百分位 */
export function toScore({ first, last, total, parts }: Curve): Score {
  const body = (values: number[]) => values.slice(first, last + 1);
  const sorted = body(total).sort((a, b) => a - b);
  return {
    total: to100(mean(body(total))),
    peak: to100(sorted[Math.floor(sorted.length * 0.9)]),
    parts: byDimension((dimension) => to100(mean(body(parts[dimension])))),
  };
}

/** 負荷換成 0–100：0 是沒有負荷，50 是參考譜的中位數，兩倍是 75 */
export function to100(load: number): number {
  return 100 * (1 - 2 ** -load);
}

export function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function byDimension<T>(make: (dimension: Dimension) => T): Record<Dimension, T> {
  return Object.fromEntries(
    DIMENSIONS.map((dimension) => [dimension, make(dimension)]),
  ) as Record<Dimension, T>;
}

/** 把一個動作散到附近幾點，加起來是 1，所以平滑後總量不變 */
function spread(center: number, first: number, last: number): [point: number, weight: number][] {
  const reach = SPREAD / HOP;
  const weights: [number, number][] = [];
  for (let point = Math.ceil(center - reach); point <= center + reach; point++) {
    if (point < first || point > last) continue;
    weights.push([point, 1 - ((point - center) / reach) ** 2]);
  }
  const sum = weights.reduce((total, [, weight]) => total + weight, 0);
  return weights.map(([point, weight]) => [point, weight / sum]);
}
