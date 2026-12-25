/** 每多切一段要付的代價，乘上起伏（變異數）和 ln(點數) */
const PENALTY = 3;
/** 起伏（標準差，分）小於這個就當成這麼大，免得把幾乎沒有變化的譜切碎 */
const LEAST_SPREAD = 5;

/** 可以切的地方：第幾點、第幾秒 */
export interface Mark {
  point: number;
  time: number;
}

/**
 * 找平均值在哪裡改變：切成幾段，讓每一點離自己那段的平均最近，多切一段要付代價。
 * marks 的頭尾是整張譜的頭尾，中間是可以切的地方；每段至少 shortest 秒。
 * 回傳每一段從第幾個 mark 開始。
 */
export function cut(values: number[], marks: Mark[], shortest: number): number[] {
  const sums = [0];
  const squares = [0];
  for (const value of values) {
    sums.push(sums.at(-1)! + value);
    squares.push(squares.at(-1)! + value * value);
  }
  /** 從 a 到 b 這段，每點離平均多遠的平方和 */
  const spread = (a: number, b: number) =>
    squares[b] - squares[a] - (sums[b] - sums[a]) ** 2 / (b - a);
  const variance = Math.max(spread(0, values.length) / values.length, LEAST_SPREAD ** 2);
  const penalty = PENALTY * variance * Math.log(values.length);

  /** 切到這裡為止的最低代價，和最後一段從哪裡開始 */
  const best = marks.map((_, i) => (i === 0 ? 0 : Infinity));
  const from = marks.map(() => 0);
  marks.forEach((stop, j) => {
    for (let i = 0; i < j && stop.time - marks[i].time > shortest - 1e-6; i++) {
      const cost = best[i] + spread(marks[i].point, stop.point) + penalty;
      if (cost >= best[j]) continue;
      best[j] = cost;
      from[j] = i;
    }
  });
  const starts: number[] = [];
  for (let j = marks.length - 1; j > 0; j = from[j]) starts.unshift(from[j]);
  return starts;
}
