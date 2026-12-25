import { type DragEvent, useState } from 'react';
import { ask } from '../analyzer.ts';
import type { AnalysisResult } from '../core/types.ts';
import { fetchSamples } from '../samples.ts';

// 暫時的畫面，只用來確認貼上、匯入、範例譜都算得完；階段 7 照 design.md 換成四個畫面
export function App() {
  const [pasted, setPasted] = useState<AnalysisResult[]>([]);
  const [imported, setImported] = useState<AnalysisResult[]>([]);
  const [problems, setProblems] = useState<string[]>([]);

  const report = (problem: string) => setProblems((all) => [...all, problem]);
  const guard = (work: Promise<unknown>, name: string) =>
    work.catch((error: Error) => report(`${name}：${error.message}`));

  const paste = async (text: string) => setPasted(await ask('analyzeCharts', text));

  /** 一份一份算，算完就先列出來 */
  const open = async (file: Blob, name: string) => {
    let found = 0;
    for (const source of await ask('readSources', file)) {
      const charts = await ask('analyzeCharts', source);
      found += charts.length;
      setImported((all) => [...all, ...charts]);
    }
    if (!found) report(`${name} 裡找不到譜面`);
  };
  const openFiles = (files: Iterable<File>) => {
    for (const file of files) guard(open(file, file.name), file.name);
  };
  const openSamples = async () => {
    for (const file of await fetchSamples()) await open(file, '範例譜');
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    openFiles(event.dataTransfer.files);
  };

  return (
    <main style={{ minHeight: '100vh' }} onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      <h1>maimai-tool</h1>
      <p>貼上 simai 譜面，或選檔案（maidata.txt、.zip、.adx）、拖進來。譜面只在這個瀏覽器裡算，不會上傳。</p>
      <textarea
        aria-label="譜面文字"
        rows={12}
        style={{ width: '100%' }}
        onChange={(e) => guard(paste(e.target.value), '貼上的文字')}
      />
      <p>
        <input
          type="file"
          aria-label="選檔案"
          multiple
          onChange={(e) => openFiles(e.target.files ?? [])}
        />{' '}
        <button type="button" onClick={() => guard(openSamples(), '範例譜')}>
          用範例譜看看
        </button>
      </p>
      <ul>
        {problems.map((problem, i) => (
          <li key={i}>{problem}</li>
        ))}
      </ul>
      <ol>
        {[...pasted, ...imported].map((chart, i) => (
          <li key={i}>{describe(chart)}</li>
        ))}
      </ol>
    </main>
  );
}

function describe({ title, difficulty, level, events, end, score, sections, diagnostics }: AnalysisResult) {
  const name = [title || '沒有曲名', difficulty, level].filter(Boolean).join(' ');
  const scores = `總分 ${score.total.toFixed(0)}、尖峰 ${score.peak.toFixed(0)}`;
  const unread = diagnostics.length ? `、${diagnostics.length} 處看不懂` : '';
  return `${name}：${events.length} 個音、${end.toFixed(0)} 秒、${scores}、${sections.length} 段${unread}`;
}
