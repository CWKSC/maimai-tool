// 用 charts-local/ 裡自己貼的官譜文字，算出網站要放的分析數字：npm run library
// 怎麼放、放哪些在 plan.md 的「官譜的分析數字」
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyzeCharts } from '../src/core/analyze.ts';
import { splitFields } from '../src/core/simai/fields.ts';
import type { AnalysisResult, LibraryEntry } from '../src/core/types.ts';
import { checkEntry, INDEX } from './check-public.ts';
import { corpusFiles } from './corpus.ts';

/** 只挑出可以公開的欄位。每個數字只留兩位小數：檔案小，不同版本的 Node 算出來也一樣 */
function toEntry(chart: AnalysisResult, type: LibraryEntry['type'], version: string): LibraryEntry {
  const { title, difficulty, level, events, score, timeline, sections, patterns } = chart;
  const patternCounts: LibraryEntry['patternCounts'] = {};
  for (const { rule } of patterns) patternCounts[rule] = (patternCounts[rule] ?? 0) + 1;
  const entry: LibraryEntry = {
    id: toId(`${title}-${type}-${difficulty}`),
    title,
    type,
    difficulty,
    level,
    notes: events.length,
    score,
    timeline: { hop: timeline.hop, total: timeline.total },
    sections,
    patternCounts,
    version,
  };
  return JSON.parse(
    JSON.stringify(entry, (_, value) => (typeof value === 'number' ? Number(value.toFixed(2)) : value)),
  );
}

/** id 就是檔名：Windows 的檔名和網址不能用的符號換成全形的 */
function toId(name: string): string {
  return name
    .normalize('NFC')
    .replace(/["#%*/:<>?\\|]/g, (sign) => String.fromCharCode(sign.charCodeAt(0) + 0xfee0));
}

/** 拿 tests/corpus 算一遍的指紋：演算法或參考值改了，結果有變，版本就不同 */
export function currentVersion(): string {
  const entries = corpusFiles()
    .flatMap(({ source }) => analyzeCharts(source))
    .map((chart) => toEntry(chart, 'dx', ''));
  return createHash('sha256').update(JSON.stringify(entries)).digest('hex').slice(0, 8);
}

/** 一份 maidata.txt 裡的官譜。problems 是哪幾張不能輸出、為什麼 */
export function readSong(
  source: string,
  version: string,
): { entries: LibraryEntry[]; problems: string[] } {
  const none = (problem: string) => ({ entries: [], problems: [problem] });
  const fields = splitFields(source);
  const type = fields.get('type')?.text.trim();
  if (type !== 'dx' && type !== 'std') return none('少了 &type=dx（DX 譜）或 &type=std（標準譜）');
  if (!fields.get('title')?.text.trim()) return none('少了 &title=');
  const charts = analyzeCharts(source);
  if (!charts.length) return none('沒有譜面，要貼在 &inote_5= 這種欄位後面');

  const entries: LibraryEntry[] = [];
  const problems: string[] = [];
  for (const chart of charts) {
    const entry = toEntry(chart, type, version);
    // 有看不懂的寫法，數字就不對
    const unread = chart.diagnostics.map(({ at, text, reason }) => {
      const line = source.slice(0, at).split('\n').length;
      return `第 ${line} 行「${text}」：${reason}`;
    });
    const wrong = [...unread, ...checkEntry(entry)];
    if (wrong.length) problems.push(...wrong.map((problem) => `${chart.difficulty}：${problem}`));
    else entries.push(entry);
  }
  return { entries, problems };
}

/** 一個欄位一行，看 diff 時才看得出放了什麼 */
function print(entry: LibraryEntry): string {
  const lines = Object.entries(entry).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`,
  );
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** 把 local 裡的每首歌算好，存到 library。有問題的不存，回傳原因 */
export function makeLibrary(local: string, library: string, version: string) {
  const made = new Map<string, LibraryEntry>();
  const problems: string[] = [];
  const songs = (existsSync(local) ? readdirSync(local, { withFileTypes: true }) : [])
    .filter((song) => song.isDirectory())
    .map(({ name }) => name)
    .sort();
  for (const name of songs) {
    const file = join(local, name, 'maidata.txt');
    const song = existsSync(file)
      ? readSong(readFileSync(file, 'utf8'), version)
      : { entries: [], problems: ['裡面沒有 maidata.txt'] };
    problems.push(...song.problems.map((problem) => `${name}　${problem}`));
    for (const entry of song.entries) {
      if (made.has(entry.id)) problems.push(`${name}　${entry.difficulty}：別的資料夾已經有同一張`);
      else made.set(entry.id, entry);
    }
  }

  if (made.size) mkdirSync(library, { recursive: true });
  for (const [id, entry] of made) writeFileSync(join(library, `${id}.json`), print(entry));

  // 別台電腦上算好的這裡沒有原文，所以留著，不刪
  const ids = (existsSync(library) ? readdirSync(library) : [])
    .filter((name) => name.endsWith('.json') && name !== INDEX)
    .map((name) => name.slice(0, -'.json'.length))
    .sort();
  if (existsSync(library)) writeFileSync(join(library, INDEX), `${JSON.stringify(ids, null, 2)}\n`);
  const kept = ids
    .filter((id) => !made.has(id))
    .map((id) => {
      const old: LibraryEntry = JSON.parse(readFileSync(join(library, `${id}.json`), 'utf8'));
      return old.version === version ? id : `${id}（舊版）`;
    });
  return { entries: [...made.values()], problems, kept };
}

if (import.meta.main) {
  const root = join(import.meta.dirname, '..');
  const { entries, problems, kept } = makeLibrary(
    join(root, 'charts-local'),
    join(root, 'public/library'),
    currentVersion(),
  );
  for (const { title, type, difficulty, level, notes, score } of entries) {
    console.log(`${title}　${type} ${difficulty} ${level}　物量 ${notes}　總分 ${score.total}　尖峰 ${score.peak}`);
  }
  console.log(entries.length ? `存了 ${entries.length} 張` : 'charts-local/ 裡沒有可以算的譜，怎麼放見 plan.md');
  if (kept.length) console.log(`這次沒有算，照舊留著的 ${kept.length} 張：${kept.join('、')}`);
  for (const problem of problems) console.error(`沒有存：${problem}`);
  process.exitCode = problems.length ? 1 : 0;
}
