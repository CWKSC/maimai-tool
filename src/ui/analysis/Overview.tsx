import { type PointerEvent, useState } from 'react';
import { DIMENSIONS } from '../../core/load/loads.ts';
import type { AnalysisResult } from '../../core/types.ts';
import { toPercent } from '../parts/axis.ts';
import { Area, Marks, Plot, SectionNumbers, Ticks } from '../parts/Plot.tsx';
import { barAt, clock, DIMENSION_NAMES } from '../words.ts';
import css from './Overview.module.css';

interface Props {
  chart: AnalysisResult;
  /** 現在在第幾段 */
  current: number;
  /** 展開圖現在看得到第幾秒到第幾秒 */
  from: number;
  to: number;
  /** 要標出來的時間 */
  places: { start: number; end: number }[];
  isNarrow: boolean;
  onJump: (time: number) => void;
}

/** 難度時間軸和六個面向，點了跳到那個時間 */
export function Overview({ chart, current, from, to, places, isNarrow, onJump }: Props) {
  const { sections, timeline, score } = chart;
  const end = sections.at(-1)!.end;
  const [pointed, setPointed] = useState<number>();
  const timeAt = ({ currentTarget, clientX }: { currentTarget: Element; clientX: number }) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - left) / width)) * end;
  };
  return (
    <section className={css.overview} aria-label="難度時間軸">
      <div className={css.labels}>
        <div className={css.levels} aria-hidden="true">
          <span>100</span>
          <span>50</span>
        </div>
        <div className={css.numbers} aria-hidden="true">
          段落
        </div>
        {DIMENSIONS.map((dimension) => (
          <div key={dimension} className={css.dimension}>
            <span>{DIMENSION_NAMES[dimension]}</span>
            <b>{Math.round(score.parts[dimension])}</b>
          </div>
        ))}
      </div>
      <div
        className={css.time}
        onClick={(event) => onJump(timeAt(event))}
        onPointerMove={(event: PointerEvent) => setPointed(timeAt(event))}
        onPointerLeave={() => setPointed(undefined)}
      >
        <div className={css.plot}>
          <Plot sections={sections} timeline={timeline} current={current} />
        </div>
        <SectionNumbers sections={sections} current={current} />
        <div className={css.dimensions}>
          {DIMENSIONS.map((dimension) => (
            <Area key={dimension} values={timeline.parts[dimension]} hop={timeline.hop} end={end} />
          ))}
        </div>
        <Marks places={places} end={end} />
        <div
          className={css.window}
          style={{ left: toPercent(from / end), width: `max(6px, ${toPercent((to - from) / end)})` }}
        />
        <Ticks end={end} gap={isNarrow || end > 200 ? 60 : 15} />
        {pointed !== undefined && <Tip chart={chart} time={pointed} end={end} />}
      </div>
    </section>
  );
}

/** 滑到的那一刻的數字 */
function Tip({ chart, time, end }: { chart: AnalysisResult; time: number; end: number }) {
  const { tempo, timeline } = chart;
  const point = Math.min(timeline.total.length - 1, Math.round(time / timeline.hop));
  const share = time / end;
  return (
    <div className={css.pointer} style={{ left: toPercent(share) }}>
      <dl className={css.tip} data-side={share > 0.8 ? 'left' : 'right'}>
        <div>
          <dt>{clock(time)}</dt>
          <dd>第 {barAt(tempo, time).bar} 小節</dd>
        </div>
        <div>
          <dt>難度</dt>
          <dd>
            <b>{Math.round(timeline.total[point])}</b>
          </dd>
        </div>
        {DIMENSIONS.map((dimension) => (
          <div key={dimension}>
            <dt>{DIMENSION_NAMES[dimension]}</dt>
            <dd>{Math.round(timeline.parts[dimension][point])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
