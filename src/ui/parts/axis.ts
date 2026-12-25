// 時間軸怎麼畫：橫的是時間，直的是 0–100 的分數

/** 線畫在這個框裡，再拉成要的大小 */
export const FRAME = { width: 1000, height: 100 };

/** 每 hop 秒一點，連成線 */
export function linePath(values: number[], hop: number, end: number): string {
  const points = values.map((value, i) => {
    const x = Math.min(1, (i * hop) / end) * FRAME.width;
    return `${toTenth(x)} ${toTenth(FRAME.height - value)}`;
  });
  return `M${points.join('L')}`;
}

/** 線和底部圍起來的面積 */
export function areaPath(values: number[], hop: number, end: number): string {
  return `${linePath(values, hop, end)}V${FRAME.height}H0Z`;
}

/** 只留一位小數，網頁才不會太大 */
export function toTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export function toPercent(share: number): string {
  return `${Math.round(share * 1e4) / 100}%`;
}

/** 刻度在幾秒。太靠近結尾的不要，字會超出去 */
export function ticksOf(end: number, gap: number): number[] {
  const count = Math.max(1, Math.ceil(end / gap - 0.4));
  return Array.from({ length: count }, (_, i) => i * gap);
}
