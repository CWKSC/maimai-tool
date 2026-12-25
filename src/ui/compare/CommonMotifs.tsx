import { useState } from 'react';
import type { CommonMotif, PatternRule } from '../../core/types.ts';
import type { Sheet } from '../book.ts';
import { useNarrow } from '../hooks.ts';
import { Glyph } from '../parts/Glyph.tsx';
import { clock } from '../words.ts';
import css from './CommonMotifs.module.css';

/** 先列幾組 */
const FEW = { wide: 8, narrow: 4 };

interface Props {
  motifs: CommonMotif[];
  /** motifs 裡的 chart 是這裡的第幾張 */
  sheets: Sheet[];
  letters: string[];
  picked?: PatternRule | CommonMotif;
  onPick: (motif: CommonMotif) => void;
  onOpen: (sheet: string, at: number) => void;
}

export function CommonMotifs({ motifs, sheets, letters, picked, onPick, onOpen }: Props) {
  const isNarrow = useNarrow();
  const [isAll, setAll] = useState(false);
  const shown = isAll ? motifs : motifs.slice(0, isNarrow ? FEW.narrow : FEW.wide);
  return (
    <section className={css.common}>
      <header>
        <h2>共通配置</h2>
        <span>轉向、左右鏡像後相同的也算</span>
      </header>
      {motifs.length === 0 && <p>這幾張譜沒有共通的配置。</p>}
      <div className={css.list}>
        {shown.map((motif, i) => {
          const [first] = motif.places;
          const byChart = Map.groupBy(motif.places, ({ chart }) => chart);
          return (
            <div key={i} className={css.motif} data-picked={motif === picked}>
              <button
                type="button"
                aria-pressed={motif === picked}
                aria-label="在上面的時間軸標出這個配置"
                onClick={() => onPick(motif)}
              >
                <Glyph events={sheets[first.chart].chart.events} start={first.start} end={first.end} />
              </button>
              <div>
                <h3>
                  {motif.size} 步，{byChart.size} 張譜都有
                </h3>
                <p>
                  {[...byChart].map(([chart, places]) => (
                    <span key={chart}>
                      <b>{letters[chart]}</b>
                      {places.map(({ start }) => (
                        <button
                          key={start}
                          type="button"
                          className="linked"
                          aria-label={`看 ${letters[chart]} 的 ${clock(start)}`}
                          onClick={() => onOpen(sheets[chart].id, start)}
                        >
                          {clock(start)}
                        </button>
                      ))}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      {shown.length < motifs.length && (
        <button type="button" className="outlined" onClick={() => setAll(true)}>
          再看 {motifs.length - shown.length} 組
        </button>
      )}
    </section>
  );
}
