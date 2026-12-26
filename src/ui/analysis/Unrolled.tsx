import {
  type KeyboardEvent,
  memo,
  type MouseEvent,
  type RefCallback,
  type RefObject,
  useMemo,
  useRef,
} from 'react';
import type { Action } from '../../core/hands/actions.ts';
import { BAR, beatAt, timeAt } from '../../core/tempo.ts';
import type { AnalysisResult, HandHint, PatternHit, PatternRule } from '../../core/types.ts';
import type { Fixed } from '../hands.ts';
import { LANES, laneOf, momentOf } from '../notes/lanes.ts';
import { Notes, Sample, Tracks } from '../notes/Notes.tsx';
import { toTenth } from '../parts/axis.ts';
import css from './Unrolled.module.css';
import { HEAD } from './usePane.ts';

/** 八格左右各留多寬：左邊寫小節，右邊寫配置 */
const MARGIN = { wide: [56, 92], narrow: [34, 30] };
const WIDEST_LANE = 66;
/** 點到離音多近（px）算點到它 */
const EXACT = 12;
const NEARBY = 30;

interface Props {
  chart: AnalysisResult;
  hands: HandHint[];
  actions: Action[];
  /** 一秒多高 */
  scale: number;
  /** 捲動的框裡面多寬 */
  width: number;
  /** 只畫這兩個高度之間 */
  first: number;
  last: number;
  /** 圓盤畫的是第幾拍 */
  beat: number;
  /** 有的話，其他音變淡 */
  lit?: ReadonlySet<number>;
  /** 正在標出哪一種配置 */
  rule?: PatternRule;
  fixed: Fixed;
  moved: ReadonlySet<number>;
  selected?: number;
  isNarrow: boolean;
  isPlaying: boolean;
  paneRef: RefCallback<HTMLDivElement>;
  /** 標出播到哪裡的線，位置由外面直接改，才不用每一格重畫 */
  lineRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  /** 使用者用滾輪或手指捲 */
  onDrag: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onSelect: (event?: number) => void;
  onZoom: (factor: number) => void;
}

/** 展開圖 */
export const Unrolled = memo(function Unrolled(props: Props) {
  const { chart, hands, scale, width, isNarrow, onSelect, onZoom } = props;
  const { events, sections } = chart;
  const sheet = useRef<HTMLDivElement>(null);
  const [left, right] = isNarrow ? MARGIN.narrow : MARGIN.wide;
  const lane = Math.max(1, Math.min(WIDEST_LANE, Math.floor((width - left - right) / LANES.length)));

  /** 先看有沒有點在音上，再看點到哪條星星的軌道，最後才是附近的音 */
  const pick = (event: MouseEvent) => {
    const box = sheet.current!.getBoundingClientRect();
    const x = event.clientX - box.left - left;
    const y = event.clientY - box.top;
    const nearest = (reach: number) => {
      let best: number | undefined;
      events.forEach((note, i) => {
        const [noteX, noteY] = [laneOf(note.position, hands[i].hand) * lane, momentOf(note) * scale];
        // 音是橫的長條，所以左右可以差多一點
        const away = Math.hypot((noteX - x) * 0.7, noteY - y);
        if (away < reach) [best, reach] = [i, away];
      });
      return best;
    };
    const track = (event.target as Element).closest('[data-event]')?.getAttribute('data-event');
    onSelect(nearest(EXACT) ?? (track ? Number(track) : nearest(NEARBY)));
  };

  return (
    <>
      <div className={css.tools}>
        <Legend hasImpossible={hands.some(({ impossible }) => impossible)} />
        <div className={css.zoom} role="group" aria-label="縮放">
          <button type="button" className="outlined" aria-label="縮小" onClick={() => onZoom(0.8)}>
            −
          </button>
          <button type="button" className="outlined" aria-label="放大" onClick={() => onZoom(1.25)}>
            +
          </button>
        </div>
      </div>
      <div className={css.keys} aria-hidden="true">
        {LANES.map((key, i) => (
          <span key={key} style={{ left: left + i * lane, width: lane }}>
            {key}
          </span>
        ))}
      </div>
      <div
        ref={props.paneRef}
        className={css.pane}
        tabIndex={0}
        role="group"
        aria-label="展開圖。上下鍵換音，左右鍵換手，空白鍵播放"
        onScroll={props.onScroll}
        onWheel={props.onDrag}
        onTouchMove={props.onDrag}
        onKeyDown={props.onKeyDown}
      >
        <div className={css.sheet} style={{ paddingTop: HEAD }} onClick={pick}>
          <div ref={sheet} style={{ height: Math.ceil(sections.at(-1)!.end * scale) }}>
            {width > 0 && <Drawing {...props} left={left} lane={lane} />}
            <div ref={props.lineRef} className={css.playhead} hidden={!props.isPlaying} />
          </div>
        </div>
      </div>
    </>
  );
});

function Legend({ hasImpossible }: { hasImpossible: boolean }) {
  return (
    <div className={css.legend}>
      <span>
        <Sample hint={{ hand: 'L' }} />
        左手
      </span>
      <span>
        <Sample hint={{ hand: 'R' }} />
        右手
      </span>
      <span>
        <Sample hint={{ margin: 0.5 }} />
        稍微偏向
      </span>
      <span>
        <Sample hint={{ margin: 0 }} />
        兩手都可以
      </span>
      <span>
        <Sample hint={{ crossing: true }} />
        兩手交叉
      </span>
      {hasImpossible && (
        <span>
          <Sample hint={{ impossible: true }} />
          排不出打法
        </span>
      )}
    </div>
  );
}

function Drawing(props: Props & { left: number; lane: number }) {
  const { chart, hands, actions, scale, width, first, last, beat, lit, rule } = props;
  const { fixed, moved, selected, isNarrow, left, lane } = props;
  const { events, tempo, sections, patterns } = chart;
  const right = lane * LANES.length;
  const height = last - first;
  const y = (time: number) => toTenth(time * scale);
  const isDrawn = (time: number) => time * scale > first && time * scale < last;
  const tags = useMemo(() => (isNarrow ? [] : toTags(patterns, scale)), [patterns, scale, isNarrow]);

  const beats: number[] = [];
  const end = Math.min(last / scale, sections.at(-1)!.end + 0.01);
  for (let i = Math.max(0, Math.floor(beatAt(tempo, first / scale))); timeAt(tempo, i) < end; i++) {
    beats.push(i);
  }
  const notes = { events, hands, from: first / scale, to: last / scale, lane, scale, lit };

  return (
    <>
      <svg
        className={css.lanes}
        style={{ top: first, left }}
        width={right}
        height={height}
        viewBox={`0 ${first} ${right} ${height}`}
        aria-hidden="true"
      >
        <rect className={css.ground} data-hand="L" y={first} width={right / 2} height={height} />
        <rect className={css.ground} data-hand="R" x={right / 2} y={first} width={right / 2} height={height} />
        <rect
          className={css.beat}
          y={y(timeAt(tempo, beat))}
          width={right}
          height={(timeAt(tempo, beat + 1) - timeAt(tempo, beat)) * scale}
        />
        {beats.map((i) => (
          <path key={i} className={i % BAR ? css.line : css.bar} d={`M0 ${y(timeAt(tempo, i))}h${right}`} />
        ))}
        <path className={css.middle} d={`M${right / 2} ${first}v${height}`} />
        <Tracks {...notes} />
      </svg>
      <svg
        className={css.over}
        style={{ top: first }}
        width={width}
        height={height}
        viewBox={`${-left} ${first} ${width} ${height}`}
        aria-hidden="true"
      >
        {beats
          .filter((i) => i % BAR === 0)
          .map((i) => (
            <text key={i} className={css.number} x={-8} y={y(timeAt(tempo, i)) + 14}>
              {i / BAR + 1}
            </text>
          ))}
        {sections.map(({ start }, i) =>
          isDrawn(start) ? (
            <g key={i} className={css.cut}>
              <path d={`M${-left} ${y(start)}H${right}`} />
              <text x={-left} y={y(start) - 7}>
                {isNarrow ? `${i + 1}段` : `第 ${i + 1} 段`}
              </text>
            </g>
          ) : null,
        )}
        {tags.map((tag) =>
          tag.end * scale > first && tag.start * scale < last ? (
            <g key={`${tag.rule} ${tag.start}`} className={css.tag} opacity={!lit || tag.rule === rule ? 1 : 0.25}>
              <path
                d={`M${right + 10 + tag.column * 42} ${y(tag.start)}V${Math.max(y(tag.start) + 4, y(tag.end))}`}
              />
              <text x={right + 16 + tag.column * 42} y={y(tag.start) + 9}>
                {tag.rule}
              </text>
            </g>
          ) : null,
        )}
        <Notes {...notes} actions={actions} fixed={fixed} moved={moved} selected={selected} />
      </svg>
    </>
  );
}

/** 配置的範圍寫在右邊，最多兩排。同時有三種以上的話，後面的放不下就不寫 */
export function toTags(patterns: PatternHit[], scale: number) {
  const free = [0, 0];
  return patterns.flatMap(({ rule, start, end }) => {
    const column = free.findIndex((time) => time <= start - 0.02 || time === 0);
    if (column < 0) return [];
    // 名稱有 17 px 高，太短的範圍也要留位置
    free[column] = Math.max(end, start + 17 / scale);
    return [{ rule, start, end, column }];
  });
}
