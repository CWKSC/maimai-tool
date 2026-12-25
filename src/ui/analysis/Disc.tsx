import { memo } from 'react';
import { type Point, positionXY } from '../../core/geometry.ts';
import type { Action } from '../../core/hands/actions.ts';
import type { HandHint, NoteEvent } from '../../core/types.ts';
import { certainty } from '../hands.ts';
import { toTenth } from '../parts/axis.ts';
import { type Arrow, type Dot, readBeat } from './beat.ts';
import css from './Disc.module.css';

/** 外圈的按鍵離中心多遠 */
const RADIUS = 100;
const DOT = 14;
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8];
const SENSORS = ['C', ...['A', 'B', 'D', 'E'].flatMap((ring) => KEYS.map((key) => ring + key))];

interface Props {
  events: NoteEvent[];
  hands: HandHint[];
  actions: Action[];
  /** 畫第 from 秒到第 to 秒 */
  from: number;
  to: number;
  selected?: number;
}

/** 圓盤：一拍裡的音照先後編號，箭頭是手的移動 */
export const Disc = memo(function Disc({ events, hands, actions, from, to, selected }: Props) {
  const { dots, arrows, tracks } = readBeat(events, hands, actions, from, to, selected);
  return (
    <svg
      className={css.disc}
      viewBox="-134 -134 268 268"
      role="img"
      aria-label="圓盤：這一拍的音和先後順序"
    >
      <path className={css.ground} data-hand="L" d={`M0 ${-RADIUS}A100 100 0 0 0 0 ${RADIUS}Z`} />
      <path className={css.ground} data-hand="R" d={`M0 ${-RADIUS}A100 100 0 0 1 0 ${RADIUS}Z`} />
      <circle className={css.rim} r={RADIUS} />
      {SENSORS.map((position) => {
        const [x, y] = toXY(positionXY(position));
        return <circle key={position} className={css.sensor} cx={x} cy={y} r={1.6} />;
      })}
      {KEYS.map((key) => {
        const [x, y] = toXY(positionXY(String(key)), 1.22);
        return (
          <text key={key} className={css.key} x={x} y={y + 5}>
            {key}
          </text>
        );
      })}
      {tracks.map(({ event, hand, strokes }) =>
        strokes.map((stroke, i) => (
          <path
            key={`${event} ${i}`}
            className={css.track}
            data-hand={hand}
            data-selected={event === selected}
            d={`M${stroke.map((point) => toXY(point).join(' ')).join('L')}`}
          />
        )),
      )}
      {arrows.map((arrow) => (
        <path key={arrow.event} className={css.arrow} data-hand={arrow.hand} d={arrowPath(arrow)} />
      ))}
      {dots.map((dot) => (
        <DotMark key={`${dot.position} ${dot.hand}`} dot={dot} hint={hands[dot.event]} />
      ))}
    </svg>
  );
});

function DotMark({ dot, hint }: { dot: Dot; hint: HandHint }) {
  const { position, hand, numbers, isSelected, isShared } = dot;
  /** 編號多的話，圓點拉長 */
  const half = DOT + (numbers.length - 1) * 9;
  const [middle, y] = toXY(positionXY(position));
  const side = hand === 'L' ? -1 : 1;
  const x = isShared ? middle + side * (half + 1) : middle;
  const ring = (more: number) => (
    <rect
      className={more ? css.selected : css.dot}
      x={x - half - more}
      y={y - DOT - more}
      width={(half + more) * 2}
      height={(DOT + more) * 2}
      rx={DOT + more}
    />
  );
  return (
    <g data-hand={hand} data-certainty={certainty(hint)}>
      {isSelected && ring(5)}
      {ring(0)}
      <text className={css.number} x={x} y={y + 5.5}>
        {numbers.join('·')}
      </text>
    </g>
  );
}

/** 換成畫面的座標：y 往下是正 */
function toXY([x, y]: Point, reach = 1): [number, number] {
  return [toTenth(x * RADIUS * reach), toTenth(-y * RADIUS * reach)];
}

/** 箭頭的頭尾離圓點一小段 */
function arrowPath({ from, to }: Arrow): string {
  const [start, end] = [toXY(from), toXY(to)];
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const [x, y] = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
  const tail = [start[0] + x * 15, start[1] + y * 15];
  const tip = [end[0] - x * 18, end[1] - y * 18];
  const barb = (side: number) => [tip[0] - x * 7 + side * y * 5, tip[1] - y * 7 - side * x * 5];
  const at = (point: number[]) => point.map(toTenth).join(' ');
  return `M${at(tail)}L${at(tip)}M${at(barb(-1))}L${at(tip)}L${at(barb(1))}`;
}
