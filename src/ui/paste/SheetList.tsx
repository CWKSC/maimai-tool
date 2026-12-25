import { groupSongs, type Sheet, type Source } from '../book.ts';
import { Area } from '../parts/Plot.tsx';
import { describeSize, nameLevel, nameSong } from '../words.ts';
import css from './SheetList.module.css';

interface Props {
  sheets: Sheet[];
  /** 輸入框裡的那一份 */
  input: Source;
  onName: (title: string, level: string) => void;
  onOpen: (sheet: string) => void;
  onMore: () => void;
}

/** 這次貼上的譜 */
export function SheetList({ sheets, input, onName, onOpen, onMore }: Props) {
  const { title, level } = input;
  const lacksTitle = input.sheets.some(({ chart }) => !chart.title);
  const lacksLevel = input.sheets.some(({ chart }) => !chart.level);
  return (
    <section className={css.list}>
      <header>
        <h2>這次貼上的譜</h2>
        <button type="button" className="outlined" onClick={onMore}>
          再貼一張
        </button>
      </header>
      {lacksTitle && (
        <div className={css.names}>
          <p>這段文字沒有寫曲名，可以自己補上</p>
          <input
            aria-label="曲名"
            placeholder="曲名"
            value={title}
            onChange={(event) => onName(event.target.value, level)}
          />
          {lacksLevel && (
            <input
              aria-label="等級"
              placeholder="等級"
              value={level}
              onChange={(event) => onName(title, event.target.value)}
            />
          )}
        </div>
      )}
      {groupSongs(sheets).map((song) => (
        <div key={song[0].id}>
          <h3>{nameSong(song[0].title)}</h3>
          {song.map(({ id, chart, level }) => (
            <button key={id} type="button" className={css.sheet} onClick={() => onOpen(id)}>
              <span>
                <b>{nameLevel(chart.difficulty, level)}</b>
                <small>{describeSize(chart.events.length, chart.sections)}</small>
              </span>
              <span className={css.area}>
                <Area
                  values={chart.timeline.total}
                  hop={chart.timeline.hop}
                  end={chart.sections.at(-1)!.end}
                />
              </span>
              <span className={css.score}>{Math.round(chart.score.total)}</span>
            </button>
          ))}
        </div>
      ))}
      <button
        type="button"
        className={`filled ${css.go}`}
        onClick={() => onOpen((input.sheets[0] ?? sheets[0]).id)}
      >
        看分析
      </button>
    </section>
  );
}
