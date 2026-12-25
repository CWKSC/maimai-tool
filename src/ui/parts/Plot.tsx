import { memo } from 'react';
import type { Section, Timeline } from '../../core/types.ts';
import { clock } from '../words.ts';
import { areaPath, FRAME, linePath, ticksOf, toPercent } from './axis.ts';
import css from './Plot.module.css';

const VIEW = `0 0 ${FRAME.width} ${FRAME.height}`;

interface PlotProps {
  sections: Section[];
  timeline: Pick<Timeline, 'hop' | 'total'>;
  /** 標出第幾段 */
  current?: number;
}

/** 難度時間軸：灰底是每一段的分數，黑線是當下的難度 */
export const Plot = memo(function Plot({ sections, timeline, current }: PlotProps) {
  const end = sections.at(-1)!.end;
  return (
    <div className={css.plot} aria-hidden="true">
      {sections.map((section, i) => (
        <div
          key={i}
          className={css.section}
          data-current={i === current}
          style={{
            left: toPercent(section.start / end),
            width: `calc(${toPercent((section.end - section.start) / end)} - 2px)`,
            height: `${Math.round(section.score)}%`,
          }}
        />
      ))}
      <svg className={css.line} viewBox={VIEW} preserveAspectRatio="none">
        <path d={linePath(timeline.total, timeline.hop, end)} />
      </svg>
    </div>
  );
});

/** 時間軸下面，每一段的編號 */
export const SectionNumbers = memo(function SectionNumbers({ sections, current }: Omit<PlotProps, 'timeline'>) {
  const end = sections.at(-1)!.end;
  return (
    <div className={css.numbers} aria-hidden="true">
      {sections.map((section, i) => (
        <div
          key={i}
          data-current={i === current}
          style={{
            left: toPercent(section.start / end),
            width: toPercent((section.end - section.start) / end),
          }}
        >
          <span>{i + 1}</span>
        </div>
      ))}
    </div>
  );
});

interface AreaProps {
  values: number[];
  hop: number;
  end: number;
}

/** 小的時間軸：只有面積，大小由外面決定 */
export const Area = memo(function Area({ values, hop, end }: AreaProps) {
  return (
    <svg className={css.area} viewBox={VIEW} preserveAspectRatio="none" aria-hidden="true">
      <path d={areaPath(values, hop, end)} />
    </svg>
  );
});

/** 在時間軸上標出幾段時間 */
export function Marks({ places, end }: { places: { start: number; end: number }[]; end: number }) {
  return (
    <div className={css.marks} aria-hidden="true">
      {places.map((place, i) => (
        <span
          key={i}
          style={{
            left: toPercent(place.start / end),
            width: `max(3px, ${toPercent((place.end - place.start) / end)})`,
          }}
        />
      ))}
    </div>
  );
}

export function Ticks({ end, gap }: { end: number; gap: number }) {
  return (
    <div className={css.ticks} aria-hidden="true">
      {ticksOf(end, gap).map((time) => (
        <span key={time} style={{ left: toPercent(time / end) }}>
          {clock(time)}
        </span>
      ))}
    </div>
  );
}
