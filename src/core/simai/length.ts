/** 方括號裡寫的長度，單位是秒。wait 是星星開始滑之前等多久，長壓用不到 */
export interface Length {
  wait: number;
  duration: number;
}

const N = String.raw`(\d+\.?\d*|\.\d+)`;
/** 等待##、BPM#、分拍:幾個（或秒數） */
const LENGTH = new RegExp(`^(?:${N}##)?(?:${N}?#)?(?:${N}:${N}|${N})$`);

/** `8:3`、`#1.5`、`160#8:3`、`160#2`、`3##1.5`、`3##8:3`、`3##160#8:3`；看不懂就回傳 null */
export function parseLength(text: string, bpm: number): Length | null {
  const found = LENGTH.exec(text);
  if (!found) return null;
  const [wait, ownBpm, divider, count, seconds] = found
    .slice(1)
    .map((part) => (part === undefined ? undefined : Number(part)));
  // 只有一個數字時，看不出是秒還是分拍
  if (seconds !== undefined && !text.includes('#')) return null;
  if (divider === 0 || ownBpm === 0) return null;
  const tempo = ownBpm ?? bpm;
  return {
    wait: wait ?? 60 / tempo,
    duration: seconds ?? (240 / tempo / divider!) * count!,
  };
}
