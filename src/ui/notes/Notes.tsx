import { memo, useMemo } from 'react';
import type { Action } from '../../core/hands/actions.ts';
import { SAME_TIME } from '../../core/steps.ts';
import type { HandHint, NoteEvent } from '../../core/types.ts';
import { certainty, type Fixed } from '../hands.ts';
import { toTenth } from '../parts/axis.ts';
import { laneOf, momentOf, movesOf, routesOf } from './lanes.ts';
import css from './Notes.module.css';
import { arrowPath, circlePath, diamondPath, pillPath, starPath } from './shapes.ts';

/** 單點有多寬（占一格的幾成）、多高，星星頭、觸碰、軌道起點有多大 */
const PILL_SHARE = 0.76;
const PILL = 10.5;
const STAR = 11.5;
const TOUCH = 9.5;
const SLIDE = 6;
/** 沒有被標出來的音變多淡 */
const FADED = 0.16;

interface Props {
  events: NoteEvent[];
  hands: HandHint[];
  /** 只畫這段時間的。y 從譜面開頭算，x 從第一格的左邊算 */
  from: number;
  to: number;
  /** 一格多寬、一秒多高 */
  lane: number;
  scale: number;
  /** 有的話，其他音變淡 */
  lit?: ReadonlySet<number>;
}

/** 墊在音下面的：星星的軌道、長壓的身體。會畫到外面去，要放在剛好 8 格寬的框裡 */
export const Tracks = memo(function Tracks(props: Props) {
  const { events, hands, from, to, lane, scale, lit } = props;
  return events.map((event, i) => {
    const { kind, time, end } = event;
    if (end === undefined || time > to || end < from) return null;
    const { hand } = hands[i];
    const y = (at: number) => toTenth(at * scale);
    const x = toTenth(laneOf(event.position, hand) * lane);
    return (
      <g key={i} data-hand={hand} data-event={i} opacity={lit?.has(i) === false ? FADED : 1}>
        {kind === 'slide' ? (
          toTracks(events, event, lane, scale).map((points, j) => (
            <g key={j}>
              <path className={css.track} d={`M${points.map((p) => p.map(toTenth).join(' ')).join('L')}`} />
              <path className={css.arrow} d={arrowPath(points.at(-2)!, points.at(-1)!)} />
            </g>
          ))
        ) : (
          <>
            <path className={css.held} d={`M${x} ${y(time)}V${y(end)}`} />
            <path className={css.release} d={`M${x - 11} ${y(end)}h22`} />
          </>
        )}
      </g>
    );
  });
});

/** 一顆星星要畫的每一筆，換成 x、y */
function toTracks(events: NoteEvent[], event: NoteEvent, lane: number, scale: number) {
  const { position, slideStart: start, end, path } = event;
  // 同一個鍵同時出去好幾顆的話，錯開才不會疊在一起
  const twins = events.filter(
    (other) =>
      other.kind === 'slide' &&
      other.position === position &&
      Math.abs(other.slideStart! - start!) < SAME_TIME,
  );
  const offset = (twins.indexOf(event) - (twins.length - 1) / 2) * 10;
  return routesOf(path!).flatMap((route) =>
    [0, -8, 8]
      .map((shift) => route.map(([at, share]): [number, number] => [at + shift, share]))
      .filter((shifted) => shifted.some(([at]) => at >= 0) && shifted.some(([at]) => at <= 8))
      .map((shifted) =>
        shifted.map(([at, share]): [number, number] => [
          at * lane + offset,
          (start! + (end! - start!) * share) * scale,
        ]),
      ),
  );
}

interface NotesProps extends Props {
  actions: Action[];
  fixed?: Fixed;
  /** 跟著換手的音 */
  moved?: ReadonlySet<number>;
  selected?: number;
}

/** 音，和同一隻手的移動 */
export const Notes = memo(function Notes(props: NotesProps) {
  const { events, hands, actions, from, to, lane, scale, lit, fixed, moved, selected } = props;
  const moves = useMemo(() => movesOf(events, hands, actions), [events, hands, actions]);
  const opacity = (event: number) => (lit?.has(event) === false ? FADED : 1);
  const at = ([x, time]: [number, number]) => `${toTenth(x * lane)} ${toTenth(time * scale)}`;
  return (
    <>
      {moves.map((move) =>
        move.to[1] > from && move.from[1] < to ? (
          <path
            key={move.event}
            className={css.move}
            data-hand={move.hand}
            opacity={0.6 * opacity(move.event)}
            d={`M${at(move.from)}L${at(move.to)}`}
          />
        ) : null,
      )}
      {events.map((event, i) =>
        event.time < to && momentOf(event) > from ? (
          <Note
            key={i}
            event={event}
            hint={hands[i]}
            lane={lane}
            scale={scale}
            opacity={opacity(i)}
            isFixed={fixed?.has(i)}
            isMoved={moved?.has(i)}
            isSelected={i === selected}
          />
        ) : null,
      )}
    </>
  );
});

interface NoteProps {
  event: NoteEvent;
  hint: HandHint;
  lane: number;
  scale: number;
  opacity: number;
  isFixed?: boolean;
  isMoved?: boolean;
  isSelected?: boolean;
}

function Note({ event, hint, lane, scale, opacity, isFixed, isMoved, isSelected }: NoteProps) {
  const { kind, position, star, time, end, path } = event;
  const { hand, crossing, impossible } = hint;
  const x = toTenth(laneOf(position, hand) * lane);
  const y = toTenth(momentOf(event) * scale);
  const width = lane * PILL_SHARE;
  const isSlide = kind === 'slide';
  const isTouch = kind === 'touch' || kind === 'touchhold';

  /** 同樣的形狀，大一圈 */
  const outline = (more: number) => {
    if (isTouch) return diamondPath(x, y, TOUCH + more * 1.3);
    if (star) return starPath(x, y, STAR + more * 1.3);
    if (isSlide) return circlePath(x, y, SLIDE + more);
    return pillPath(x, y, width + more * 2, PILL + more * 2, hand);
  };
  /** 跟著換手的框。星星畫在滑完的地方，因為起點和星星頭疊在一起 */
  const frame = () => {
    if (isSlide) {
      const [tipX, tipY] = [laneOf(String(path!.at(-1)!.to), hand) * lane, end! * scale];
      return diamondPath(tipX, tipY, 17);
    }
    if (isTouch || star) return diamondPath(x, y, 19);
    return `M${toTenth(x - width / 2 - 6)} ${y - 11}h${toTenth(width + 12)}v22h${-toTenth(width + 12)}Z`;
  };

  return (
    <g
      data-hand={hand}
      data-certainty={certainty(hint)}
      data-impossible={impossible}
      opacity={opacity}
    >
      {isSlide && <path className={css.wait} d={`M${x} ${toTenth(time * scale)}V${y}`} />}
      {isMoved && <path className={css.moved} d={frame()} />}
      {crossing && <path className={css.crossing} d={outline(3.5)} />}
      {(!isSlide || impossible) && <path className={css.shape} d={outline(0)} />}
      {impossible && <path className={css.cross} d={`M${x - 4} ${y - 3.4}l8 6.8m0 -6.8l-8 6.8`} />}
      {isTouch && (
        <text className={css.letter} x={x} y={y + 3.8}>
          {position[0]}
        </text>
      )}
      {isFixed && <circle className={css.fixed} cx={x} cy={y} r={2.6} />}
      {isSelected && (
        <path
          className={css.selected}
          d={`M${toTenth(x - width / 2)} ${y - 15}h-9v30h9M${toTenth(x + width / 2)} ${y - 15}h9v30h-9`}
        />
      )}
    </g>
  );
}

/** 圖例用的小圖 */
export function Sample({ hint }: { hint: Partial<HandHint> }) {
  const { hand = 'L', margin = 1, crossing, impossible } = hint;
  return (
    <svg width={30} height={16} viewBox="0 0 30 16" aria-hidden="true">
      <g
        data-hand={hand}
        data-certainty={certainty({ margin } as HandHint)}
        data-impossible={impossible}
      >
        {crossing && <path className={css.crossing} d={pillPath(15, 8, 27, 14, hand)} />}
        <path className={css.shape} d={pillPath(15, 8, crossing ? 20 : 24, crossing ? 8 : 10, hand)} />
        {impossible && <path className={css.cross} d="M11 4.6l8 6.8m0 -6.8l-8 6.8" />}
      </g>
    </svg>
  );
}
