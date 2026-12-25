import { type ReactNode, useEffect, useState } from 'react';
import { ask } from '../../analyzer.ts';
import { DIMENSIONS } from '../../core/load/loads.ts';
import type { AnalysisResult, CommonMotif, PatternRule } from '../../core/types.ts';
import { groupSongs, type Sheet } from '../book.ts';
import { useNarrow } from '../hooks.ts';
import { toPercent } from '../parts/axis.ts';
import { Bar } from '../parts/Bar.tsx';
import { NoSheets } from '../parts/NoSheets.tsx';
import { Marks, Plot, Ticks } from '../parts/Plot.tsx';
import { clock, count, describeSize, DIMENSION_NAMES, nameLevel, nameSong } from '../words.ts';
import { CommonMotifs } from './CommonMotifs.tsx';
import css from './Compare.module.css';

/** 有幾個就最多比幾張 */
const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  sheets: Sheet[];
  onOpen: (sheet: string, at?: number) => void;
  onPaste: () => void;
}

export function Compare({ sheets, onOpen, onPaste }: Props) {
  const isNarrow = useNarrow();
  /** 使用者挑過才有，沒挑過就是前幾張 */
  const [chosen, setChosen] = useState<string[]>();
  /** 在時間軸上標出來的配置 */
  const [picked, setPicked] = useState<PatternRule | CommonMotif>();

  const all = groupSongs(sheets).flat();
  const shown = chosen
    ? chosen.flatMap((id) => all.find((sheet) => sheet.id === id) ?? [])
    : all.slice(0, LETTERS.length);
  const rest = all.filter((sheet) => !shown.includes(sheet));
  const isFull = shown.length === LETTERS.length;
  const charts = shown.map(({ chart }) => chart);
  const motifs = useCommonMotifs(charts);
  if (all.length === 0) return <NoSheets onPaste={onPaste} />;

  const choose = (next: Sheet[]) => setChosen(next.map(({ id }) => id));
  const pick = (next: PatternRule | CommonMotif) => setPicked(next === picked ? undefined : next);
  const placesIn = (i: number) => {
    if (typeof picked === 'string') return charts[i].patterns.filter(({ rule }) => rule === picked);
    // 換了譜的話，原本標的那一個就不算了
    if (!picked || !motifs?.includes(picked)) return [];
    return picked.places.filter(({ chart }) => chart === i);
  };
  const longest = Math.max(1, ...charts.map(endOf));

  return (
    <main className={css.page}>
      <section>
        <div className={css.head}>
          <h1>比較</h1>
          <div className={css.time}>
            <Ticks end={longest} gap={isNarrow ? 60 : 30} />
          </div>
          <span>總分</span>
          <span>尖峰</span>
        </div>
        {shown.map((sheet, i) => {
          const { chart, title, level } = sheet;
          const { events, sections, timeline, score, difficulty } = chart;
          return (
            <div key={sheet.id} className={css.row}>
              <span className={css.letter}>{LETTERS[i]}</span>
              <button type="button" className={css.name} onClick={() => onOpen(sheet.id)}>
                <b>{nameSong(title)}</b>
                <span>
                  <strong>{nameLevel(difficulty, level)}</strong>
                  {isNarrow ? clock(endOf(chart)) : describeSize(events.length, sections)}
                </span>
              </button>
              <div className={css.time}>
                <div style={{ width: toPercent(endOf(chart) / longest) }}>
                  <div className={css.plot}>
                    <Plot sections={sections} timeline={timeline} />
                  </div>
                  <Marks places={placesIn(i)} end={endOf(chart)} />
                </div>
              </div>
              <span className={css.total}>{Math.round(score.total)}</span>
              <span className={css.peak}>{Math.round(score.peak)}</span>
              <button
                type="button"
                className={css.drop}
                aria-label={`把 ${LETTERS[i]} 拿掉`}
                onClick={() => choose(shown.filter((other) => other !== sheet))}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M1.5 1.5l11 11m0 -11l-11 11" />
                </svg>
              </button>
            </div>
          );
        })}
        {rest.length > 0 && (
          <div className={css.rest}>
            <span>
              加進來{isFull && `（最多 ${LETTERS.length} 張，先拿掉一張）`}
            </span>
            {rest.map((sheet) => (
              <button
                key={sheet.id}
                type="button"
                className="outlined"
                disabled={isFull}
                onClick={() => choose([...shown, sheet])}
              >
                {nameSong(sheet.title)} {nameLevel(sheet.chart.difficulty, sheet.level)}
              </button>
            ))}
          </div>
        )}
        {shown.length < 2 && <p className={css.few}>至少放兩張才能比較。</p>}
      </section>

      {shown.length > 1 && (
        <>
          <section>
            <h2>六個面向</h2>
            <div className={css.dimensions}>
              {DIMENSIONS.map((dimension) => {
                const values = charts.map(({ score }) => Math.round(score.parts[dimension]));
                const most = Math.max(...values);
                return (
                  <div key={dimension}>
                    <h3>{DIMENSION_NAMES[dimension]}</h3>
                    {values.map((value, i) => (
                      <Bar key={i} name={LETTERS[i]} value={value} isTop={value > 0 && value === most} />
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
          <div className={css.patterns}>
            <Rules charts={charts} picked={picked} onPick={pick} />
            {motifs && (
              <CommonMotifs
                motifs={motifs}
                sheets={shown}
                letters={LETTERS}
                picked={picked}
                onPick={pick}
                onOpen={onOpen}
              />
            )}
          </div>
        </>
      )}
    </main>
  );
}

interface RulesProps {
  charts: AnalysisResult[];
  picked?: PatternRule | CommonMotif;
  onPick: (rule: PatternRule) => void;
}

/** 每種配置在每張譜裡幾次。越多張有的排越前面，一樣多就比總次數 */
function Rules({ charts, picked, onPick }: RulesProps) {
  const found = new Map<PatternRule, number[]>();
  charts.forEach(({ patterns }, i) => {
    for (const { rule } of patterns) {
      const counts = found.get(rule) ?? charts.map(() => 0);
      counts[i]++;
      found.set(rule, counts);
    }
  });
  const size = (counts: number[]) => counts.filter(Boolean).length;
  const sum = (counts: number[]) => counts.reduce((a, b) => a + b, 0);
  const rows = [...found].sort(([, a], [, b]) => size(b) - size(a) || sum(b) - sum(a));
  const cell = (counts: number[], i: number): ReactNode => {
    const isTop = counts[i] === Math.max(...counts);
    return <td key={i}>{isTop ? <b>{count(counts[i])}</b> : count(counts[i])}</td>;
  };
  return (
    <section>
      <h2>配置次數</h2>
      {rows.length === 0 ? (
        <p>這幾張譜沒有明顯的配置。</p>
      ) : (
        <table className={css.rules}>
          <thead>
            <tr>
              <th scope="col">配置</th>
              {charts.map((_, i) => (
                <th key={i} scope="col">
                  {LETTERS[i]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([rule, counts]) => (
              <tr key={rule} data-picked={rule === picked}>
                <th scope="row">
                  <button type="button" aria-pressed={rule === picked} onClick={() => onPick(rule)}>
                    {rule}
                  </button>
                </th>
                {counts.map((_, i) => cell(counts, i))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function endOf({ sections }: AnalysisResult): number {
  return sections.at(-1)!.end;
}

/** 幾張譜的共通配置，越多張有的排越前面，一樣多就比長度。還沒算好是 undefined */
function useCommonMotifs(charts: AnalysisResult[]): CommonMotif[] | undefined {
  const [found, setFound] = useState({ charts, motifs: undefined as CommonMotif[] | undefined });
  const isSame =
    charts.length === found.charts.length && charts.every((chart, i) => chart === found.charts[i]);
  const motifs = isSame ? found.motifs : undefined;
  useEffect(() => {
    if (motifs) return;
    let isStale = false;
    const find = async () => {
      const all = await ask('findCommonMotifs', charts);
      const size = ({ places }: CommonMotif) => new Set(places.map(({ chart }) => chart)).size;
      if (!isStale) setFound({ charts, motifs: all.sort((a, b) => size(b) - size(a) || b.size - a.size) });
    };
    // Worker 壞掉的話貼譜那邊會說，這裡就空著
    find().catch(() => {});
    return () => {
      isStale = true;
    };
    // 個數不能變，所以沒有的也要列
  }, LETTERS.map((_, i) => charts[i]));
  return motifs;
}
