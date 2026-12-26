// 播放的設定，換譜也留著
export interface Options {
  /** 幾倍速 */
  rate: number;
  isLooping: boolean;
  hasSound: boolean;
  /** 音飛得多快，1 到 5 */
  flight: number;
}

export const RATES = [0.25, 0.5, 0.75, 1];
/** 每一級從出現到按下去要幾秒 */
const LEADS = [1.2, 0.85, 0.6, 0.42, 0.3];
export const FASTEST = LEADS.length;

export const USUAL: Options = { rate: 1, isLooping: false, hasSound: true, flight: 3 };

export function leadOf({ flight }: Options): number {
  return LEADS[flight - 1];
}
