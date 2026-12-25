// 音的形狀，給 SVG 的 path 用
import type { Hand } from '../../core/types.ts';
import { toTenth } from '../parts/axis.ts';

/** 單點和長壓的頭。左手的左端、右手的右端是圓的，不看顏色也分得出來 */
export function pillPath(x: number, y: number, width: number, height: number, hand: Hand): string {
  const radius = height / 2;
  const side = hand === 'L' ? -1 : 1;
  const flat = toTenth(x - (side * width) / 2);
  const round = toTenth(x + side * (width / 2 - radius));
  const [top, bottom] = [toTenth(y - radius), toTenth(y + radius)];
  const turn = hand === 'L' ? 0 : 1;
  return `M${flat} ${top}H${round}A${radius} ${radius} 0 0 ${turn} ${round} ${bottom}H${flat}Z`;
}

/** 五角星，尖端朝上 */
export function starPath(x: number, y: number, radius: number): string {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5;
    const reach = i % 2 ? radius * 0.46 : radius;
    return `${toTenth(x + reach * Math.sin(angle))} ${toTenth(y - reach * Math.cos(angle))}`;
  });
  return `M${corners.join('L')}Z`;
}

export function diamondPath(x: number, y: number, radius: number): string {
  const [left, right] = [toTenth(x - radius), toTenth(x + radius)];
  const [top, bottom] = [toTenth(y - radius), toTenth(y + radius)];
  return `M${toTenth(x)} ${top}L${right} ${toTenth(y)}L${toTenth(x)} ${bottom}L${left} ${toTenth(y)}Z`;
}

export function circlePath(x: number, y: number, radius: number): string {
  const arc = (width: number) => `a${radius} ${radius} 0 0 0 ${width} 0`;
  return `M${toTenth(x - radius)} ${toTenth(y)}${arc(2 * radius)}${arc(-2 * radius)}Z`;
}

/** 從 from 指向 to 的實心箭頭，尖端在 to */
export function arrowPath(from: [number, number], to: [number, number]): string {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const [x, y] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const corner = (side: number) => {
    return `${toTenth(to[0] - x * 11 + side * y * 7)} ${toTenth(to[1] - y * 11 - side * x * 7)}`;
  };
  return `M${toTenth(to[0])} ${toTenth(to[1])}L${corner(-1)}L${corner(1)}Z`;
}
