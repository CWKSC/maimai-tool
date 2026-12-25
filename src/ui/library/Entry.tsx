import { DIMENSIONS } from '../../core/load/loads.ts';
import type { LibraryEntry } from '../../core/types.ts';
import { Bar } from '../parts/Bar.tsx';
import { Plot, SectionNumbers } from '../parts/Plot.tsx';
import {
  clockRange,
  describeSize,
  DIMENSION_NAMES,
  listChanges,
  listPatterns,
  nameLevel,
} from '../words.ts';
import css from './Entry.module.css';

export const TYPE_NAMES: Record<LibraryEntry['type'], string> = { dx: 'DX', std: '標準' };

/** 選到的那張官譜 */
export function Entry({ entry }: { entry: LibraryEntry }) {
  const { title, type, difficulty, level, notes, score, timeline, sections } = entry;
  const changes = listChanges(sections);
  const counts = Object.entries(entry.patternCounts).sort(([, a], [, b]) => b - a);
  return (
    <section className={css.entry} aria-label="選到的譜">
      <header>
        <div>
          <h2>{title}</h2>
          <p>
            <span>{TYPE_NAMES[type]}</span>
            <span>{nameLevel(difficulty, level)}</span>
            <span>{describeSize(notes, sections)}</span>
          </p>
        </div>
        <p className={css.scores}>
          <span>
            總分 <b>{Math.round(score.total)}</b>
          </span>
          <span>
            尖峰 <b>{Math.round(score.peak)}</b>
          </span>
        </p>
      </header>
      <div className={css.plot}>
        <Plot sections={sections} timeline={timeline} />
      </div>
      <SectionNumbers sections={sections} />
      <ol className={css.sections}>
        {sections.map((section, i) => (
          <li key={i}>
            <b>{i + 1}</b>
            <span className={css.muted}>{clockRange(section)}</span>
            <span>{listPatterns(section.patterns)}</span>
            <span className={css.muted}>{changes[i]}</span>
            <b className={css.score}>{Math.round(section.score)}</b>
          </li>
        ))}
      </ol>
      <h3>六個面向</h3>
      <div className={css.dimensions}>
        {DIMENSIONS.map((dimension) => (
          <Bar
            key={dimension}
            name={DIMENSION_NAMES[dimension]}
            value={Math.round(score.parts[dimension])}
          />
        ))}
      </div>
      <h3>配置次數</h3>
      <p className={css.counts}>
        {counts.length === 0 && listPatterns([])}
        {counts.map(([rule, times]) => (
          <span key={rule}>
            {rule} <b>{times}</b>
          </span>
        ))}
      </p>
    </section>
  );
}
