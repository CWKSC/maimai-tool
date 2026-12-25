import css from './NoSheets.module.css';

/** 分析和比較，還沒有譜的時候 */
export function NoSheets({ onPaste }: { onPaste: () => void }) {
  return (
    <main className={css.page}>
      <h1>還沒有譜</h1>
      <button type="button" className="filled" onClick={onPaste}>
        貼上譜面
      </button>
    </main>
  );
}
