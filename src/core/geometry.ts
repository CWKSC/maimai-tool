import type { NoteEvent, PathStep, SlideShape, Turn } from './types.ts';

/** 中心是 (0, 0)，往右、往上是正，外圈的按鍵離中心 1 */
export type Point = [x: number, y: number];

/** 觸碰各圈離中心多遠，外圈的按鍵是 1 */
const RADIUS: Record<string, number> = { A: 0.85, B: 0.42, D: 0.85, E: 0.62 };

/** 左右鏡像後會變成另一種的形狀；< 和 > 要看起點，另外算 */
const MIRRORED: Partial<Record<SlideShape, SlideShape>> = {
  p: 'q',
  q: 'p',
  pp: 'qq',
  qq: 'pp',
  s: 'z',
  z: 's',
};

export function positionXY(position: string): Point {
  if (position === 'C') return [0, 0];
  const ring = position.slice(0, -1);
  const number = Number(position.at(-1));
  // 1 號按鍵在正上方偏右 22.5 度，順時針每 45 度一個；D、E 的 1 號在正上方
  return polar((number - (isOnAxis(ring) ? 1 : 0.5)) * (Math.PI / 4), RADIUS[ring] ?? 1);
}

/** 從正上方順時針轉 angle、離中心 radius 的點 */
export function polar(angle: number, radius: number): Point {
  return [radius * Math.sin(angle), radius * Math.cos(angle)];
}

export function distance(a: Point, b: Point): number {
  const x = a[0] - b[0];
  const y = a[1] - b[1];
  // 排左右手時會算幾十萬次，Math.hypot 慢很多
  return Math.sqrt(x * x + y * y);
}

/** 弧線星星（< 或 >）是不是順時針。> 是往右滑，所以起點在上半圈才是順時針 */
export function isClockwise(shape: '<' | '>', from: number): boolean {
  return (shape === '>') === isTopHalf(from);
}

export function turnPosition(position: string, turn: Turn): string {
  if (position === 'C') return position;
  const ring = position.slice(0, -1);
  const number = Number(position.at(-1));
  // 左右鏡像時，外圈的 1 換成 8；D、E 的 1 在正上方，換完還是 1
  return ring + turnKey(turn.mirror && isOnAxis(ring) ? number - 1 : number, turn);
}

export function turnStep(step: PathStep, turn: Turn): PathStep {
  const from = turnKey(step.from, turn);
  let shape = (turn.mirror && MIRRORED[step.shape]) || step.shape;
  if (shape === '<' || shape === '>') {
    const clockwise = isClockwise(shape, step.from) !== turn.mirror;
    shape = clockwise === isTopHalf(from) ? '>' : '<';
  }
  const turned: PathStep = { shape, from, to: turnKey(step.to, turn) };
  if (step.via !== undefined) turned.via = turnKey(step.via, turn);
  return turned;
}

export function turnEvent(event: NoteEvent, turn: Turn): NoteEvent {
  const turned: NoteEvent = { ...event, position: turnPosition(event.position, turn) };
  if (event.path) turned.path = event.path.map((step) => turnStep(step, turn));
  return turned;
}

function turnKey(key: number, turn: Turn): number {
  return (((turn.mirror ? 9 - key : key) - 1 + turn.rotate) % 8) + 1;
}

/** 這一圈的 1 號是不是在正上方 */
function isOnAxis(ring: string): boolean {
  return ring === 'D' || ring === 'E';
}

/** 按鍵在不在上半圈：7、8、1、2 */
function isTopHalf(key: number): boolean {
  return key <= 2 || key >= 7;
}
