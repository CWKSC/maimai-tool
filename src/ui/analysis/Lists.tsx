import { memo } from 'react';
import { DIMENSIONS } from '../../core/load/loads.ts';
import { SAME_TIME } from '../../core/steps.ts';
import type { AnalysisResult, HandHint, PatternHit, PatternRule } from '../../core/types.ts';
import { toPercent } from '../parts/axis.ts';
import { Glyph } from '../parts/Glyph.tsx';
import { Area } from '../parts/Plot.tsx';
import {
  barAt,
  clock,
  clockRange,
  describeTurn,
  DIMENSION_NAMES,
  listChanges,
  listPatterns,
} from '../words.ts';
import css from './Lists.module.css';
import { isSamePick, type Picked } from './picked.ts';

interface SectionsProps {
  chart: AnalysisResult;
  hands: HandHint[];
  current: number;
  onJump: (time: number) => void;
}

export const Sections = memo(function Sections({ chart, hands, current, onJump }: SectionsProps) {
  const { sections, tempo, events } = chart;
  const changes = listChanges(sections);
  const crossings = hands.filter(({ crossing }) => crossing).map(({ event }) => events[event].time);
  return sections.map((section, i) => {
    const { start, end, score, patterns, hardest, sameAs } = section;
    const isInside = (time: number) => time > start - SAME_TIME && time < end - SAME_TIME;
    return (
      <div key={i} className={css.section} data-current={i === current}>
        <button type="button" aria-pressed={i === current} onClick={() => onJump(start)}>
          <b>{i + 1}</b>
          <span className={css.when}>{clockRange(section)}</span>
          <span className={css.what}>{listPatterns(patterns)}</span>
          <span className={css.change}>{changes[i]}</span>
          <span className={css.score}>{Math.round(score)}</span>
        </button>
        {i === current && (
          <p>
            <button type="button" className="linked" onClick={() => onJump(hardest)}>
              最難：第 {barAt(tempo, hardest).bar} 小節
            </button>
            <span>交叉 {crossings.filter(isInside).length} 次</span>
            {sameAs && (
              <button type="button" className="linked" onClick={() => onJump(sections[sameAs.section].start)}>
                {Math.round(sameAs.share * 100)}% 和第 {sameAs.section + 1} 段相同，{describeTurn(sameAs)}
              </button>
            )}
          </p>
        )}
      </div>
    );
  });
});

/** 手機的時間軸放不下六個面向，放在段落清單上面 */
export const Dimensions = memo(function Dimensions({ chart }: { chart: AnalysisResult }) {
  const { score, timeline, sections } = chart;
  return (
    <div className={css.dimensions}>
      {DIMENSIONS.map((dimension) => (
        <div key={dimension}>
          <span>{DIMENSION_NAMES[dimension]}</span>
          <b>{Math.round(score.parts[dimension])}</b>
          <Area
            values={timeline.parts[dimension]}
            hop={timeline.hop}
            end={sections.at(-1)!.end}
          />
        </div>
      ))}
    </div>
  );
});

interface PatternsProps {
  /** 每種配置在哪裡，次數多的在前面 */
  groups: [PatternRule, PatternHit[]][];
  end: number;
  picked?: Picked;
  onPick: (picked: Picked) => void;
}

export const Patterns = memo(function Patterns({ groups, end, picked, onPick }: PatternsProps) {
  return groups.map(([rule, hits]) => (
    <button
      key={rule}
      type="button"
      className={css.pattern}
      aria-pressed={isSamePick(picked, { rule })}
      onClick={() => onPick({ rule })}
    >
      <span>
        <b>{rule}</b>
        <span>{hits.length} 次</span>
      </span>
      <span className={css.places} aria-hidden="true">
        {hits.map((hit, i) => (
          <span
            key={i}
            style={{
              left: toPercent(hit.start / end),
              width: `max(2px, ${toPercent((hit.end - hit.start) / end)})`,
            }}
          />
        ))}
      </span>
    </button>
  ));
});

interface MotifsProps {
  chart: AnalysisResult;
  picked?: Picked;
  onPick: (picked: Picked, time?: number) => void;
}

export const Motifs = memo(function Motifs({ chart, picked, onPick }: MotifsProps) {
  const { motifs, events } = chart;
  return motifs.map(({ size, places }, i) => {
    const isPicked = isSamePick(picked, { motif: i });
    return (
      <div key={i} className={css.motif} data-current={isPicked}>
        <button
          type="button"
          aria-pressed={isPicked}
          aria-label="標出這個配置"
          onClick={() => onPick({ motif: i })}
        >
          <Glyph events={events} start={places[0].start} end={places[0].end} />
        </button>
        <div>
          <p>
            {size} 步 × {places.length} 處
          </p>
          <ul>
            {places.map((place, j) => (
              <li key={j}>
                <button type="button" onClick={() => onPick({ motif: i }, place.start)}>
                  <span className="linked">{clock(place.start)}</span>
                  <span className={css.turn}>{j ? describeTurn(place) : '第一次出現'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  });
});
