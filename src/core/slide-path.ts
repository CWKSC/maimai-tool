import { distance, isClockwise, type Point, polar, positionXY } from './geometry.ts';
import type { PathStep } from './types.ts';

const TURN = 2 * Math.PI;
/** 相鄰的鍵差幾度 */
const KEY = TURN / 8;
/** 曲線每幾度取一點 */
const STEP = KEY / 8;

/** p、q 繞著中心轉。這個大小讓 1 沿切線出去、不繞的話，剛好會到 4 或 6 */
const SMALL_LOOP = Math.cos(1.5 * KEY);
/** pp、qq 的圓通過中心，另一邊差一點碰到外圈 */
const BIG_LOOP = 0.46;

/**
 * 星星的軌道，每一筆是一串點。扇形（w）有三筆，其他只有一筆。
 * 形狀照官方規格；長度和播放器的箭頭數核對過，見 tests/slide-path.test.ts。
 */
export function slideStrokes(path: PathStep[]): Point[][] {
  const main: Point[] = [positionXY(String(path[0].from))];
  const sides: Point[][] = [];
  for (const step of path) {
    const start = positionXY(String(step.from));
    const end = positionXY(String(step.to));
    if (step.shape === 'w') {
      for (const angle of [keyAngle(step.to) - KEY, keyAngle(step.to) + KEY]) {
        sides.push([start, polar(angle, 1)]);
      }
    }
    main.push(...corners(step), end);
  }
  return [main, ...sides];
}

/** 沿外圈滑的是順時針（1）還是逆時針（-1）。^ 走短的那一邊 */
export function rimDirection(shape: '^' | '<' | '>', from: number, to: number): 1 | -1 {
  if (shape === '^') return (to - from + 8) % 8 < 4 ? 1 : -1;
  return isClockwise(shape, from) ? 1 : -1;
}

/** 一段軌道除了頭尾以外的點 */
function corners({ shape, from, via, to }: PathStep): Point[] {
  const start = keyAngle(from);
  const end = keyAngle(to);
  switch (shape) {
    case '-':
    case 'w':
      return [];
    case 'v':
      return [[0, 0]];
    case 'V':
      return [positionXY(String(via))];
    case 's':
    case 'z': {
      // 閃電：先到旁邊的 B，穿過中心到對面的 B
      const side = positionXY(`B${((from + (shape === 's' ? 5 : 1)) % 8) + 1}`);
      return [side, [-side[0], -side[1]]];
    }
    case '^':
    case '<':
    case '>':
      return arc([0, 0], 1, start, end, rimDirection(shape, from, to)).slice(1, -1);
    case 'q':
    case 'p':
      return loop([0, 0], SMALL_LOOP, from, to, shape === 'q' ? 1 : -1, KEY / 2);
    case 'qq':
    case 'pp': {
      const direction = shape === 'qq' ? 1 : -1;
      const center = polar(start - direction * 1.5 * KEY, BIG_LOOP);
      // 圓上走不到 60 度就要出去時，播放器會多繞一圈
      return loop(center, BIG_LOOP, from, to, direction, TURN / 6);
    }
  }
}

/** 從 from 沿切線進圓，照方向（1 是順時針）繞，再沿切線到 to。少於 least 就多繞一圈 */
function loop(
  center: Point,
  radius: number,
  from: number,
  to: number,
  direction: 1 | -1,
  least: number,
): Point[] {
  const touch = (key: number, side: number) => {
    const point = positionXY(String(key));
    const angle = Math.atan2(point[0] - center[0], point[1] - center[1]);
    return angle + side * Math.acos(radius / distance(point, center));
  };
  return arc(center, radius, touch(from, direction), touch(to, -direction), direction, least);
}

/** 圓弧上的點，包含頭尾。角度從正上方順時針算 */
function arc(
  center: Point,
  radius: number,
  start: number,
  end: number,
  direction: 1 | -1,
  least = KEY / 2,
): Point[] {
  let sweep = (((end - start) * direction) % TURN + TURN) % TURN;
  if (sweep < least) sweep += TURN;
  const steps = Math.ceil(sweep / STEP - 1e-6);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const [x, y] = polar(start + (direction * sweep * i) / steps, radius);
    return [center[0] + x, center[1] + y];
  });
}

function keyAngle(key: number): number {
  return (key - 0.5) * KEY;
}
