import { distance, type Point, positionXY } from '../geometry.ts';
import { slideStrokes } from '../slide-path.ts';
import type { NoteEvent } from '../types.ts';

/** 觸碰離軌道多近，滑過去會按到 */
const RIDE_DISTANCE = 0.3;
/** 手可以比星星快或慢多少。不能不限制，不然長星星會把還沒滑到、早就滑過的都算進來 */
const RIDE_SLACK = 0.2;
/** 開始滑之前、滑完之後多久以內的觸碰也算 */
const RIDE_EARLY = 0.03;
const RIDE_LATE = 0.05;

/** 滑星星時會順便按到的觸碰：第幾個觸碰 → 第幾個星星 */
export function findRides(events: NoteEvent[]): Map<number, number> {
  const slides = events.flatMap(({ kind, slideStart, end, path }, i) =>
    kind === 'slide' ? [{ i, start: slideStart!, end: end!, strokes: slideStrokes(path!) }] : [],
  );
  const riding = new Map<number, number>();
  events.forEach(({ kind, time, position }, i) => {
    if (kind !== 'touch') return;
    const point = positionXY(position);
    const slide = slides.find(({ start, end, strokes }) => {
      if (time <= start - RIDE_EARLY || time >= end + RIDE_LATE) return false;
      const from = (time - RIDE_SLACK - start) / (end - start);
      const to = (time + RIDE_SLACK - start) / (end - start);
      return strokes.some((stroke) => distanceToStroke(point, stroke, from, to) < RIDE_DISTANCE);
    });
    if (slide) riding.set(i, slide.i);
  });
  return riding;
}

/** 離軌道的其中一段多近，from 和 to 是滑到幾成 */
function distanceToStroke(point: Point, stroke: Point[], from: number, to: number): number {
  const lengths = stroke.slice(1).map((end, i) => distance(stroke[i], end));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let nearest = Infinity;
  let done = 0;
  lengths.forEach((length, i) => {
    const start = Math.max(0, (from * total - done) / length);
    const end = Math.min(1, (to * total - done) / length);
    if (length > 0 && start < end) {
      nearest = Math.min(nearest, distanceToLine(point, stroke[i], stroke[i + 1], start, end));
    }
    done += length;
  });
  return nearest;
}

/** 離 a 到 b 這條線的其中一段多近，from 和 to 是 0–1 */
function distanceToLine(point: Point, a: Point, b: Point, from: number, to: number): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const along = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy);
  const share = Math.max(from, Math.min(to, along));
  return distance(point, [a[0] + share * dx, a[1] + share * dy]);
}
