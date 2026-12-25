import { useRef } from 'react';
import type { Diagnostic } from '../../core/types.ts';
import { type Book, inputOf, type Sheet, sheetsOf } from '../book.ts';
import { barAt } from '../words.ts';
import css from './Paste.module.css';
import { SheetList } from './SheetList.tsx';
import { Welcome } from './Welcome.tsx';

/** 看不懂的寫法，前後各帶幾個字 */
const BEFORE = 12;
const AFTER = 8;

interface Props {
  book: Book;
  problems: string[];
  isDragging: boolean;
  onEdit: (text: string, isWhole: boolean) => void;
  onName: (title: string, level: string) => void;
  onFiles: (files: Iterable<File>) => void;
  onSamples: () => void;
  onOpen: (sheet: string) => void;
}

export function Paste(props: Props) {
  const { book, problems, isDragging, onEdit, onName, onFiles, onSamples, onOpen } = props;
  const area = useRef<HTMLTextAreaElement>(null);
  /** 接下來打的或貼的，會不會把輸入框整個換掉 */
  const isWhole = useRef(false);
  const input = inputOf(book);
  const sheets = sheetsOf(book);
  const unread = input.sheets.flatMap((sheet) =>
    sheet.chart.diagnostics.map((diagnostic) => ({ sheet, diagnostic })),
  );

  const checkWhole = () => {
    const { value, selectionStart, selectionEnd } = area.current!;
    isWhole.current = selectionStart === 0 && selectionEnd === value.length;
  };
  /** 在輸入框裡選起來，捲到看得到的地方 */
  const show = ({ at, text }: Diagnostic) => {
    const box = area.current!;
    const lines = box.value.slice(0, at).split('\n');
    const { lineHeight, fontSize } = getComputedStyle(box);
    box.focus();
    box.setSelectionRange(at, at + text.length);
    box.scrollTop = (lines.length - 1) * parseFloat(lineHeight) - box.clientHeight / 2;
    // 等寬字型一個字大約是字級的 0.6 倍寬
    box.scrollLeft = lines.at(-1)!.length * parseFloat(fontSize) * 0.6 - box.clientWidth / 2;
  };

  return (
    <main className={css.page}>
      <div className={css.input}>
        <h1>
          <label htmlFor="source">貼上譜面</label>
        </h1>
        <textarea
          id="source"
          ref={area}
          className={css.area}
          data-dragging={isDragging}
          wrap="off"
          spellCheck={false}
          placeholder="把 simai 譜面文字貼在這裡，或把檔案拖進來"
          value={input.text}
          onKeyDown={checkWhole}
          onPaste={checkWhole}
          onChange={(event) => {
            onEdit(event.target.value, isWhole.current);
            isWhole.current = false;
          }}
        />
        <div className={css.files}>
          <input
            id="files"
            type="file"
            multiple
            onChange={(event) => {
              onFiles(event.target.files!);
              // 清掉才能再選同一個檔案
              event.target.value = '';
            }}
          />
          <label htmlFor="files">選檔案</label>
          <span>maidata.txt、.zip、.adx</span>
        </div>
        <p className={css.note}>
          只在這個瀏覽器裡計算，不會上傳；重新整理就會清掉。譜面文字可以到{' '}
          <a href="https://w.atwiki.jp/simai/">simai wiki</a> 找。
        </p>
        {problems.map((problem, i) => (
          <p key={i} className={css.problem}>
            {problem}
          </p>
        ))}
        {input.isRead && input.text && input.sheets.length === 0 && (
          <p className={css.problem}>這段文字裡找不到譜面</p>
        )}
        {unread.length > 0 && (
          <section className={css.unread}>
            <h2>{unread.length} 處看不懂，已略過，其餘照算</h2>
            <ul>
              {unread.map(({ sheet, diagnostic }) => (
                <li key={`${sheet.id} ${diagnostic.at}`}>
                  <Unread sheet={sheet} diagnostic={diagnostic} />
                  <button type="button" className="outlined" onClick={() => show(diagnostic)}>
                    看原文
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {sheets.length > 0 ? (
        <SheetList
          sheets={sheets}
          input={input}
          onName={onName}
          onOpen={onOpen}
          onMore={() => {
            onEdit('', true);
            area.current!.focus();
          }}
        />
      ) : (
        <Welcome onSamples={onSamples} />
      )}
      <p className={css.footer}>非官方工具，和 SEGA 無關。</p>
    </main>
  );
}

/** 一處看不懂的寫法：在哪裡、前後的字、為什麼 */
function Unread({ sheet, diagnostic }: { sheet: Sheet; diagnostic: Diagnostic }) {
  const { chart, text } = sheet;
  const { at, reason } = diagnostic;
  const end = at + diagnostic.text.length;
  const last = chart.events.findLast((event) => event.at < at);
  const { bar } = barAt(chart.tempo, last?.time ?? 0);
  return (
    <>
      <span>
        {chart.difficulty || '譜面'} 第 {bar} 小節
      </span>
      <code>
        {text.slice(Math.max(0, at - BEFORE), at).split('\n').at(-1)}
        <mark>{diagnostic.text}</mark>
        {text.slice(end, end + AFTER).split('\n')[0]}
      </code>
      <span className={css.reason}>{reason}</span>
    </>
  );
}
