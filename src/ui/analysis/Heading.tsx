import { memo } from 'react';
import type { Sheet } from '../book.ts';
import { describeSize, nameLevel, nameSong } from '../words.ts';
import css from './Heading.module.css';

interface Props {
  sheet: Sheet;
  /** 同一首歌的每個難度 */
  song: Sheet[];
  onSwitch: (sheet: string) => void;
  /** 回貼譜看哪裡看不懂 */
  onText: () => void;
}

export const Heading = memo(function Heading({ sheet, song, onSwitch, onText }: Props) {
  const { events, sections, designer, diagnostics, score } = sheet.chart;
  return (
    <header className={css.heading}>
      <div className={css.about}>
        <div className={css.title}>
          <h1>{nameSong(sheet.title)}</h1>
          <div className={css.levels} role="group" aria-label="難度">
            {song.map(({ id, chart, level }) => (
              <button key={id} type="button" aria-pressed={id === sheet.id} onClick={() => onSwitch(id)}>
                {nameLevel(chart.difficulty, level)}
              </button>
            ))}
          </div>
        </div>
        <p className={css.facts}>
          <span>{describeSize(events.length, sections)}</span>
          {designer && <span>譜師 {designer}</span>}
          {diagnostics.length > 0 && (
            <button type="button" className="linked" onClick={onText}>
              {diagnostics.length} 處看不懂，已略過
            </button>
          )}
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
  );
});
