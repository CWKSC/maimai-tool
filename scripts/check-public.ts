// 檢查會公開的檔案裡沒有官方譜面：npm run check:public
// push 之前就要跑。GitHub 上也會跑，但那時檔案已經公開了，只擋得住部署
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { byDimension } from '../src/core/load/curve.ts';
import { DIFFICULTIES } from '../src/core/simai/parse.ts';
import { readNote } from '../src/core/simai/note.ts';
import {
  type Dimension,
  type LibraryEntry,
  PATTERN_RULES,
  type PatternRule,
  type Score,
  type Section,
} from '../src/core/types.ts';
import { isZip } from '../src/files.ts';

/** 譜面文字只能放在這兩個地方：MIT 譜和自己寫的短句 */
const CHARTS_ALLOWED = /^(?:tests|public\/samples)\//;
/** 官譜的分析數字放在這裡，一張譜一個檔案 */
const LIBRARY = 'public/library/';
/** 網站列不出資料夾裡有什麼，所以另外有一份 id 的清單 */
export const INDEX = 'index.json';

/** 連續這麼多格讀得懂的音，就當成譜面文字。文件和程式裡的短例子不到一半 */
const ENOUGH = 16;
/** 中間夾一格讀不懂的扣幾分。不直接歸零，因為註解和行號會弄壞每行的第一格 */
const PENALTY = 2;

/** 裡面有沒有一段 simai 譜面：用逗號切開，看連續幾格讀得懂 */
export function hasChartText(text: string): boolean {
  let score = 0;
  // 寫在程式或 JSON 的字串裡，換行會變成 \n 兩個字
  for (const raw of text.replace(/\\+[nrt]|["'\\]/g, ' ').split(',')) {
    const cell = raw
      .replace(/\s|\([\d.]+\)|\{#?[\d.]+\}|<\/?[A-Za-z][^<>]*>/g, '')
      .replace(/^[/>*+|#-]+/, '');
    if (!cell) continue;
    score = isNotes(cell) ? score + 1 : Math.max(0, score - PENALTY);
    if (score >= ENOUGH) return true;
  }
  return false;
}

function isNotes(cell: string): boolean {
  // 12 是 1/2，但三位數以上多半只是數字
  if (/^\d{3,}$/.test(cell)) return false;
  return cell.split(/[/`]/).every((note) => !note || !readNote(note, 120).problems.length);
}

/** 壓縮檔看裡面的每個檔案。UTF-16 的英文和數字夾著 0，拿掉就讀得懂 */
function hasChart(bytes: Uint8Array): boolean {
  if (isZip(bytes)) return Object.values(unzipSync(bytes)).some(hasChart);
  return hasChartText(new TextDecoder().decode(bytes.filter((byte) => byte !== 0)));
}

/** 哪裡不合規定，沒有就是空的。at 是哪個欄位 */
type Check = (value: unknown, at: string) => string[];

const rule =
  (isRight: (value: unknown) => boolean, expected: string): Check =>
  (value, at) =>
    isRight(value) ? [] : [`${at} 要是${expected}`];

const number = (least: number, most = Infinity) =>
  rule(
    (value) => typeof value === 'number' && value >= least && value <= most,
    most === Infinity ? ` ${least} 以上的數字` : ` ${least} 到 ${most} 的數字`,
  );

const text = (pattern: RegExp, expected: string) =>
  rule((value) => typeof value === 'string' && pattern.test(value), expected);

const oneOf = (...options: unknown[]) =>
  rule((value) => options.includes(value), ` ${options.join('、')} 其中一個`);

const list =
  (check: Check): Check =>
  (value, at) =>
    Array.isArray(value)
      ? value.flatMap((item, i) => check(item, `${at}[${i}]`))
      : [`${at} 要是陣列`];

const optional =
  (check: Check): Check =>
  (value, at) =>
    value === undefined ? [] : check(value, at);

/** T 的欄位要全部列出來，少一個或多一個都編不過 */
const object =
  <T>(fields: { [K in keyof T]-?: Check }): Check =>
  (value, at) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return [`${at || 'JSON'} 要是物件`];
    }
    const name = (key: string) => (at ? `${at}.${key}` : key);
    const own = value as Record<string, unknown>;
    return [
      ...Object.keys(own)
        .filter((key) => !Object.hasOwn(fields, key))
        .map((key) => `${name(key)} 不是規定的欄位`),
      ...Object.entries<Check>(fields).flatMap(([key, check]) => check(own[key], name(key))),
    ];
  };

const SCORE = number(0, 100);
const SECONDS = number(0);
const COUNT = number(1);

const ENTRY = object<LibraryEntry>({
  id: text(/./, '文字'),
  title: text(/\S/, '曲名'),
  type: oneOf('dx', 'std'),
  difficulty: oneOf(...DIFFICULTIES),
  level: text(/^\d+\+?\??$/, '等級，例如 12+'),
  notes: COUNT,
  score: object<Score>({
    total: SCORE,
    peak: SCORE,
    parts: object<Record<Dimension, number>>(byDimension(() => SCORE)),
  }),
  timeline: object<LibraryEntry['timeline']>({
    // 再密就看得出每個音的時間
    hop: number(0.5),
    total: list(SCORE),
  }),
  sections: list(
    object<Section>({
      start: SECONDS,
      end: SECONDS,
      score: SCORE,
      change: number(-100, 100),
      patterns: list(oneOf(...PATTERN_RULES)),
      hardest: SECONDS,
      sameAs: optional(
        object<NonNullable<Section['sameAs']>>({
          section: number(0),
          rotate: number(0, 7),
          mirror: oneOf(true, false),
          share: number(0, 1),
        }),
      ),
    }),
  ),
  patternCounts: object<Record<PatternRule, number>>(
    Object.fromEntries(PATTERN_RULES.map((name) => [name, optional(COUNT)])) as Record<
      PatternRule,
      Check
    >,
  ),
  version: text(/^[0-9a-f]{8}$/, '8 個字的版本'),
});

/** 一張官譜的分析數字哪裡不合規定。只能有 LibraryEntry 的欄位 */
export function checkEntry(entry: unknown): string[] {
  return ENTRY(entry, '');
}

/** public/library/ 的每個檔案。names 是檔名，read 讀內容 */
function checkLibrary(names: string[], read: (name: string) => string): string[] {
  const ids: string[] = [];
  let index: unknown = [];
  const problems = names.flatMap((name) => {
    if (!/^[^/]+\.json$/.test(name)) return [`${name}：這裡只能放 npm run library 產生的 JSON`];
    let content: unknown;
    try {
      content = JSON.parse(read(name));
    } catch {
      return [`${name}：不是 JSON`];
    }
    if (name === INDEX) {
      index = content;
      return [];
    }
    const id = name.slice(0, -'.json'.length);
    ids.push(id);
    const wrong = checkEntry(content);
    if (!wrong.length && (content as LibraryEntry).id !== id) wrong.push('id 和檔名不同');
    return wrong.map((problem) => `${name}：${problem}`);
  });
  if (JSON.stringify(index) !== JSON.stringify(ids.sort())) {
    problems.push(`${INDEX}：和資料夾裡的檔案對不上，重跑 npm run library`);
  }
  return problems.map((problem) => LIBRARY + problem);
}

/** root 這個 repo 裡不能公開的東西，沒有就是空的 */
export function checkPublic(root: string): string[] {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, maxBuffer: Infinity });
  const problems: string[] = [];
  const look = (path: string, bytes: Uint8Array, where = () => '') => {
    if (CHARTS_ALLOWED.test(path)) return;
    try {
      if (hasChart(bytes)) problems.push(`${path}：有譜面文字${where()}`);
    } catch {
      problems.push(`${path}：壓縮檔打不開，看不出裡面有沒有譜面${where()}`);
    }
  };

  // 進了 git 的，和還沒進但沒有被 .gitignore 擋下來的
  const listed = git('ls-files', '-z', '--cached', '--others', '--exclude-standard');
  const paths = [...new Set(listed.toString().split('\0'))].filter(
    (path) => path && lstatSync(join(root, path), { throwIfNoEntry: false })?.isFile(),
  );
  for (const path of paths) look(path, readFileSync(join(root, path)));

  // 還沒 push 的 commit：之後刪掉了，歷史裡還是看得到
  const unpushed = ['HEAD', '--not', '--remotes'];
  const blobs = git('rev-list', '--objects', '--filter=object:type=blob', ...unpushed);
  for (const line of blobs.toString().split('\n')) {
    const [, blob, path] = /^(\w+) (.+)$/.exec(line) ?? [];
    if (!path) continue;
    look(path, git('cat-file', 'blob', blob), () => {
      const commits = git('log', '--format=%h', `--find-object=${blob}`, ...unpushed);
      return `，在 commit ${commits.toString().trim().split('\n').at(-1)} 裡，要從歷史拿掉才能 push`;
    });
  }

  const names = paths
    .filter((path) => path.startsWith(LIBRARY))
    .map((path) => path.slice(LIBRARY.length));
  return [...problems, ...checkLibrary(names, (name) => readFileSync(join(root, LIBRARY, name), 'utf8'))];
}

if (import.meta.main) {
  const problems = checkPublic(join(import.meta.dirname, '..'));
  for (const problem of problems) console.error(problem);
  console.log(
    problems.length
      ? `有 ${problems.length} 個問題，不能公開`
      : '可以公開：譜面文字只在 tests/ 和 public/samples/，官譜只有規定的欄位',
  );
  process.exitCode = problems.length ? 1 : 0;
}
