import { memo } from 'react';
import { SAME_TIME, toSteps } from '../../core/steps.ts';
import type { NoteEvent } from '../../core/types.ts';
import { laneOf } from '../notes/lanes.ts';
import css from './Glyph.module.css';

/** 8 格各寬 9，高 56 */
const LANE = 9;
const HEIGHT = 56;

interface Props {
  events: NoteEvent[];
  /** 畫第一步到最後一步 */
  start: number;
  end: number;
}

/** 一段配置的小圖：橫的是八個鍵，直的是先後，由上往下 */
export const Glyph = memo(function Glyph({ events, start, end }: Props) {
  const steps = toSteps(events, ({ time }) => time > start - SAME_TIME && time < end + SAME_TIME);
  const height = HEIGHT / steps.length;
  return (
    <svg className={css.glyph} viewBox={`0 0 ${LANE * 8} ${HEIGHT}`} aria-hidden="true">
      <path d={`M${LANE * 4} 0V${HEIGHT}`} />
      {steps.map((step, i) =>
        step.events
          .filter((event) => events[event].kind !== 'slide')
          .map((event) => (
            <ellipse
              key={event}
              cx={laneOf(events[event].position, 'L') * LANE}
              cy={(i + 0.5) * height}
              rx={3}
              ry={Math.min(3, height * 0.45)}
            />
          )),
      )}
    </svg>
  );
});
