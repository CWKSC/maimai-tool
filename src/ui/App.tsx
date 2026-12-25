import { Activity, type DragEvent, useState } from 'react';
import { Analysis } from './analysis/Analysis.tsx';
import css from './App.module.css';
import { openSheet, sheetsOf } from './book.ts';
import { Compare } from './compare/Compare.tsx';
import { Library } from './library/Library.tsx';
import { Paste } from './paste/Paste.tsx';
import { useBook } from './useBook.ts';

const TABS = { paste: '貼譜', analysis: '分析', compare: '比較', library: '官譜' };
type Screen = keyof typeof TABS;

export function App() {
  const { book, change, problems, edit, addFiles, addSamples } = useBook();
  const [screen, setScreen] = useState<Screen>('paste');
  const [isDragging, setDragging] = useState(false);
  const sheets = sheetsOf(book);
  const sheet = openSheet(book);

  const go = (next: Screen) => {
    setScreen(next);
    scrollTo(0, 0);
  };
  const goPaste = () => go('paste');
  const open = (id: string, at?: number) => {
    change({ type: 'open', sheet: id, at });
    go('analysis');
  };
  const pickFiles = (files: Iterable<File>) => {
    goPaste();
    addFiles([...files].map((file) => ({ name: file.name, file })));
  };

  // 檔案拖到哪一頁的哪裡都收，不然瀏覽器會離開這一頁去開檔案，貼上的譜就沒了
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');
  const drag = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(true);
  };
  const drop = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(false);
    pickFiles(event.dataTransfer.files);
  };

  /** 換頁只是藏起來，回來時還在原本的地方 */
  const mode = (name: Screen) => (name === screen ? 'visible' : 'hidden');
  return (
    <div
      className={css.app}
      onDragOver={drag}
      onDragLeave={(event) => event.relatedTarget === null && setDragging(false)}
      onDrop={drop}
    >
      <header className={css.header}>
        <span className={css.name}>maimai-tool</span>
        <nav className={css.tabs} aria-label="主選單">
          {(Object.keys(TABS) as Screen[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-current={name === screen ? 'page' : undefined}
              onClick={() => go(name)}
            >
              {TABS[name]}
            </button>
          ))}
        </nav>
      </header>
      <Activity mode={mode('paste')}>
        <Paste
          book={book}
          problems={problems}
          isDragging={isDragging}
          onEdit={edit}
          onName={(title, level) => change({ type: 'name', title, level })}
          onFiles={pickFiles}
          onSamples={addSamples}
          onOpen={open}
        />
      </Activity>
      <Activity mode={mode('analysis')}>
        <Analysis
          sheet={sheet}
          sheets={sheets}
          at={book.open.at}
          visit={book.open.visit}
          onSwitch={(id) => change({ type: 'switch', sheet: id })}
          onFix={(id, fixed) => change({ type: 'fix', sheet: id, fixed })}
          onText={(source) => {
            change({ type: 'recall', id: source });
            goPaste();
          }}
          onPaste={goPaste}
        />
      </Activity>
      <Activity mode={mode('compare')}>
        <Compare sheets={sheets} onOpen={open} onPaste={goPaste} />
      </Activity>
      <Activity mode={mode('library')}>
        <Library onPaste={goPaste} />
      </Activity>
    </div>
  );
}
