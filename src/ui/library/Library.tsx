import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { LibraryEntry } from '../../core/types.ts';
import { useNarrow } from '../hooks.ts';
import { Area } from '../parts/Plot.tsx';
import { count, nameLevel } from '../words.ts';
import { Entry, TYPE_NAMES } from './Entry.tsx';
import css from './Library.module.css';
import { type Column, COLUMNS, findEntries, HARDEST_FIRST, levelsOf, reorder } from './list.ts';
import { useEntries } from './useEntries.ts';

export function Library({ onPaste }: { onPaste: () => void }) {
  const isNarrow = useNarrow();
  const { entries, problem } = useEntries();
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('');
  const [order, setOrder] = useState(HARDEST_FIRST);
  const [chosen, setChosen] = useState<string>();
  /** 手機上，正在看選到的那張 */
  const [isOpen, setOpen] = useState(false);
  /** 打開之前清單捲到哪裡 */
  const place = useRef(0);

  const found = findEntries(entries ?? [], { title, level }, order);
  const entry = found.find(({ id }) => id === chosen) ?? found[0];
  const open = (id: string) => {
    setChosen(id);
    setOpen(true);
    if (!isNarrow) return;
    place.current = scrollY;
    scrollTo(0, 0);
  };
  const close = () => {
    // 清單要先畫出來，才捲得回去
    flushSync(() => setOpen(false));
    scrollTo(0, place.current);
  };

  if (isNarrow && isOpen && entry) {
    return (
      <main className={css.page}>
        <button type="button" className={`outlined ${css.back}`} onClick={close}>
          回到清單
        </button>
        <Entry entry={entry} />
      </main>
    );
  }
  return (
    <main className={css.page}>
      <div className={css.list}>
        <h1>官譜</h1>
        <p>
          這裡只有分析數字，沒有譜面。想看每個音怎麼打，請
          <button type="button" className={`linked ${css.paste}`} onClick={onPaste}>
            貼上譜面
          </button>
          。
        </p>
        {problem && !entries && <p className={css.message}>{problem}</p>}
        {entries?.length === 0 && <p className={css.message}>還沒有補上官譜。</p>}
        {entries && entries.length > 0 && (
          <>
            <div className={css.filter}>
              <input
                type="search"
                aria-label="找曲名"
                placeholder="找曲名"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
              <select
                aria-label="等級"
                value={level}
                onChange={(event) => setLevel(event.target.value)}
              >
                <option value="">全部等級</option>
                {levelsOf(entries).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <span>{found.length} 張</span>
            </div>
            {found.length > 0 ? (
              <Table
                entries={found}
                chosen={isNarrow ? undefined : entry.id}
                order={order}
                onSort={(column) => setOrder(reorder(order, column))}
                onOpen={open}
              />
            ) : (
              <p className={css.message}>找不到這樣的譜。</p>
            )}
          </>
        )}
      </div>
      {!isNarrow && entry && (
        <div className={css.chosen}>
          <Entry entry={entry} />
        </div>
      )}
    </main>
  );
}

interface TableProps {
  entries: LibraryEntry[];
  chosen?: string;
  order: { column: Column; way: 1 | -1 };
  onSort: (column: Column) => void;
  onOpen: (id: string) => void;
}

function Table({ entries, chosen, order, onSort, onOpen }: TableProps) {
  const sortOf = (column: Column) => {
    if (column !== order.column) return 'none';
    return order.way === 1 ? 'ascending' : 'descending';
  };
  return (
    <table className={css.table}>
      <thead>
        <tr>
          {(Object.keys(COLUMNS) as Column[]).map((column) => (
            <th key={column} scope="col" data-column={column} aria-sort={sortOf(column)}>
              <button type="button" onClick={() => onSort(column)}>
                {COLUMNS[column]}
                <span aria-hidden="true">
                  {column === order.column && (order.way === 1 ? '▲' : '▼')}
                </span>
              </button>
            </th>
          ))}
          <th scope="col" data-column="timeline">
            時間軸
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => {
          const { id, title, type, difficulty, level, notes, score, timeline, sections } = entry;
          return (
            // 整列都能點；鍵盤用曲名的按鈕，按了一樣會傳到這裡
            <tr key={id} data-chosen={id === chosen} onClick={() => onOpen(id)}>
              <th scope="row" data-column="title">
                <button type="button" aria-pressed={id === chosen}>
                  {title}
                  <small>
                    {TYPE_NAMES[type]} {nameLevel(difficulty, level)}
                  </small>
                </button>
              </th>
              <td data-column="type">{TYPE_NAMES[type]}</td>
              <td data-column="difficulty">{difficulty}</td>
              <td data-column="level">{level}</td>
              <td data-column="notes">{count(notes)}</td>
              <td data-column="total">{Math.round(score.total)}</td>
              <td data-column="peak">{Math.round(score.peak)}</td>
              <td data-column="timeline">
                <Area values={timeline.total} hop={timeline.hop} end={sections.at(-1)!.end} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
