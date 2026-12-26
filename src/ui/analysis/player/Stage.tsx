import type { Point } from '../../../core/geometry.ts';
import type { HandHint, NoteEvent } from '../../../core/types.ts';
import { certainty } from '../../hands.ts';
import notes from '../../notes/Notes.module.css';
import { diamondPath, pillPath, starPath } from '../../notes/shapes.ts';
import { Ground, toXY, VIEW } from '../ground.tsx';
import css from './Stage.module.css';
import { type Closing, type Flying, showAt, type Shown, type Sliding } from './stage.ts';

/** 單點的寬和高、星星和觸碰多大 */
const PILL = { width: 34, height: 15 };
const STAR = 14;
const TOUCH = 11;
/** 觸碰的外框一開始大多少 */
const GAP = 16;

interface Props {
  events: NoteEvent[];
  hands: HandHint[];
  /** 播到第幾秒 */
  time: number;
  /** 音提早幾秒出現 */
  lead: number;
}

/** 播放中的圓盤 */
export function Stage({ events, hands, time, lead }: Props) {
  // 先按的蓋在後按的上面，軌道墊在最下面
  const shown = showAt(events, time, lead).reverse();
  const isTrack = ({ kind }: Shown) => kind === 'slide';
  return (
    <svg className={css.stage} viewBox={VIEW} role="img" aria-label="播放中的圓盤">
      <Ground />
      {[...shown.filter(isTrack), ...shown.filter((mark) => !isTrack(mark))].map((mark) => {
        const hint = hands[mark.event];
        return (
          <g
            key={mark.event}
            data-hand={hint.hand}
            data-certainty={certainty(hint)}
            data-impossible={hint.impossible}
            opacity={mark.opacity.toFixed(2)}
          >
            {mark.kind === 'slide' && <Track mark={mark} />}
            {mark.kind === 'key' && <Key mark={mark} hint={hint} isStar={events[mark.event].star} />}
            {mark.kind === 'touch' && <Touch mark={mark} letter={events[mark.event].position[0]} />}
          </g>
        );
      })}
    </svg>
  );
}

function Track({ mark: { strokes, isMoving } }: { mark: Sliding }) {
  return strokes.map(({ rest, star }, i) => (
    <g key={i}>
      <path className={notes.track} d={linePath(rest)} />
      {isMoving && <path className={css.star} d={starPath(...toXY(star), STAR)} />}
    </g>
  ));
}

function Key({ mark, hint, isStar }: { mark: Flying; hint: HandHint; isStar?: boolean }) {
  const { at, tail, size } = mark;
  const [x, y] = toXY(at);
  const shape = isStar
    ? starPath(x, y, STAR * size)
    : pillPath(x, y, PILL.width * size, PILL.height * size, hint.hand);
  return (
    <>
      {tail && <path className={css.held} strokeWidth={PILL.height * size} d={linePath([tail, at])} />}
      <path className={notes.shape} d={shape} />
    </>
  );
}

function Touch({ mark: { at, gap, left }, letter }: { mark: Closing; letter: string }) {
  const [x, y] = toXY(at);
  return (
    <>
      <path className={notes.shape} d={diamondPath(x, y, TOUCH)} />
      <text className={notes.letter} x={x} y={y + 4}>
        {letter}
      </text>
      {gap > 0 && <path className={css.frame} d={diamondPath(x, y, TOUCH + 3 + GAP * gap)} />}
      {gap === 0 && left !== undefined && (
        <path
          className={css.frame}
          pathLength={1}
          strokeDasharray={`${left.toFixed(3)} 1`}
          d={diamondPath(x, y, TOUCH + 6)}
        />
      )}
    </>
  );
}

function linePath(points: Point[]): string {
  return `M${points.map((point) => toXY(point).join(' ')).join('L')}`;
}
