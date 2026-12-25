import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { afterAll, describe, expect, test } from 'vitest';
import { checkEntry, checkPublic, hasChartText } from '../scripts/check-public.ts';
import { corpusFiles } from '../scripts/corpus.ts';
import { readSong } from '../scripts/library.ts';
import { splitFields } from '../src/core/simai/fields.ts';
import type { LibraryEntry } from '../src/core/types.ts';

const corpus = corpusFiles();
/** 每張譜的本文。兩張只開了頭，不到 30 個音，不算 */
const bodies = corpus.flatMap(({ source }) =>
  [...splitFields(source)]
    .filter(([name, { text }]) => name.startsWith('inote_') && text.length > 200)
    .map(([, { text }]) => text),
);
/** 每張譜切成 8 行一段 */
const pieces = bodies.flatMap((body) => {
  const lines = body.split('\n').filter((line) => /\d/.test(line));
  return Array.from({ length: Math.floor(lines.length / 8) }, (_, i) =>
    lines.slice(i * 8, i * 8 + 8).join('\n'),
  );
});
const everyLine = (wrap: (line: string) => string) => (text: string) =>
  text.split('\n').map(wrap).join('\n');

describe('認出譜面文字', () => {
  test.each<[string, number, (text: string) => string]>([
    ['原樣', 2, (text) => text],
    ['Windows 的換行', 2, (text) => text.replaceAll('\n', '\r\n')],
    ['JSON 的字串', 2, (text) => JSON.stringify({ text })],
    ['JSON 包兩層', 2, (text) => JSON.stringify(JSON.stringify({ text }))],
    ['註解', 2, everyLine((line) => ` * ${line}`)],
    ['Markdown 引用', 2, everyLine((line) => `> ${line}`)],
    ['一行一個字串', 2, everyLine((line) => `  '${line}',`)],
    ['字串相加', 2, everyLine((line) => `  "${line}\\n" +`)],
    ['有 <br>', 2, everyLine((line) => `${line}<br>`)],
    ['網頁的原始碼', 5, everyLine((line) => `<p>${line.replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</p>`)],
    ['前面有行號', 17, (text) => text.split('\n').map((line, i) => `${i + 1}: ${line}`).join('\n')],
  ])('整張都認得，只剪 8 行也很少漏：%s', (_, percent, wrap) => {
    expect(bodies.length).toBe(99);
    expect(bodies.filter((body) => !hasChartText(wrap(body)))).toEqual([]);
    const missed = pieces.filter((piece) => !hasChartText(wrap(piece)));
    expect((100 * missed.length) / pieces.length).toBeLessThan(percent);
  });

  test.each([
    ['文件裡的短例子', '掃鍵像 `1,2,3,4,5,6,7,8`，交互像 `1,8,1,8,1,8`。'],
    ['一串小數', JSON.stringify(Array.from({ length: 200 }, (_, i) => i / 7))],
    ['一串大的數字', JSON.stringify(Array.from({ length: 200 }, (_, i) => 111 * ((i % 8) + 1)))],
    ['很多逗號', ','.repeat(500)],
    ['一串路徑', Array.from({ length: 200 }, (_, i) => `p/${(i % 8) + 1}`).join(', ')],
    ['文章', '今天、明天, 後天, 1 個, 2 個, A, B, C, '.repeat(50)],
  ])('不是譜面：%s', (_, text) => {
    expect(hasChartText(text)).toBe(false);
  });
});

const entries = corpus.flatMap(({ source }) => {
  // 筆誤和沒寫等級的不能輸出，剩下的當成官譜
  return readSong(`&type=dx\n${source}`, '0123abcd').entries;
});
const ENTRY = entries.find((entry) => entry.sections.some(({ sameAs }) => sameAs))!;

describe('官譜的欄位', () => {
  test('算出來的都合規定，也不會被當成譜面文字', () => {
    expect(entries.length).toBeGreaterThan(80);
    for (const entry of entries) {
      expect(checkEntry(entry)).toEqual([]);
      expect(hasChartText(JSON.stringify(entry))).toBe(false);
    }
  });

  const change = (edit: (entry: any) => void) => {
    const entry = structuredClone(ENTRY);
    edit(entry);
    return checkEntry(entry);
  };
  const EVENTS = [{ time: 1.5, position: '1', hand: 'L' }];

  test.each<[string, (entry: any) => void]>([
    ['events', (entry) => (entry.events = EVENTS)],
    ['score.events', (entry) => (entry.score.events = EVENTS)],
    ['score.parts.events', (entry) => (entry.score.parts.events = 1)],
    ['timeline.parts', (entry) => (entry.timeline.parts = {})],
    ['sections[1].events', (entry) => (entry.sections[1].events = EVENTS)],
    ['patternCounts.events', (entry) => (entry.patternCounts.events = 3)],
  ])('多了 %s 會擋下來', (field, edit) => {
    expect(change(edit)).toEqual([`${field} 不是規定的欄位`]);
  });

  test('sameAs 裡多的欄位也會擋下來', () => {
    const i = ENTRY.sections.findIndex(({ sameAs }) => sameAs);
    expect(change((entry) => (entry.sections[i].sameAs.events = EVENTS))).toEqual([
      `sections[${i}].sameAs.events 不是規定的欄位`,
    ]);
  });

  test.each<[string, (entry: any) => void]>([
    ['timeline.hop', (entry) => (entry.timeline.hop = 0.01)],
    ['timeline.total[3]', (entry) => (entry.timeline.total[3] = EVENTS)],
    ['timeline.total', (entry) => (entry.timeline.total = '1,2,3')],
    ['patternCounts.縱連', (entry) => (entry.patternCounts.縱連 = EVENTS)],
    ['sections[0].patterns[0]', (entry) => (entry.sections[0].patterns = ['1,2,3'])],
    ['sections', (entry) => (entry.sections = {})],
    ['score', (entry) => (entry.score = 50)],
    ['score.peak', (entry) => (entry.score.peak = 101)],
    ['notes', (entry) => delete entry.notes],
    ['title', (entry) => (entry.title = ' ')],
    ['type', (entry) => (entry.type = 'DX')],
    ['difficulty', (entry) => (entry.difficulty = 'HARD')],
    ['level', (entry) => (entry.level = '(120){4}1,2')],
    ['version', (entry) => (entry.version = '1')],
  ])('%s 放了別的東西會擋下來', (field, edit) => {
    const problems = change(edit);
    expect(problems.length).toBe(1);
    expect(problems[0].startsWith(`${field} 要是`)).toBe(true);
  });

  test.each([[null], [[]], ['1,2,3'], [undefined]])('內容是 %j 會擋下來', (entry) => {
    expect(checkEntry(entry)).toEqual(['JSON 要是物件']);
  });
});

describe('整個 repo', () => {
  const folder = mkdtempSync(join(tmpdir(), 'maimai-public-'));
  afterAll(() => rmSync(folder, { recursive: true }));
  let count = 0;
  const chart = corpus.find(({ name }) => name === 'idol')!.source;
  /** 沒有放在 tests/ 的 */
  const other = corpus.find(({ name }) => name === 'marbleblue')!.source;
  const json = (entry: LibraryEntry) => JSON.stringify(entry);
  const file = (entry: LibraryEntry) => `public/library/${entry.id}.json`;
  const library = { [file(ENTRY)]: json(ENTRY), 'public/library/index.json': JSON.stringify([ENTRY.id]) };

  /** 開一個新的 repo，放好該有的檔案，都已經 push */
  function makeRepo() {
    const root = join(folder, String(count++));
    mkdirSync(root);
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
        cwd: root,
        env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
      }).toString();
    const put = (files: Record<string, string | Uint8Array>) => {
      for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), content);
      }
    };
    const commit = () => {
      git('add', '-A');
      git('commit', '-qm', '測試');
      return git('log', '-1', '--format=%h').trim();
    };
    const push = () => git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('init', '-q');
    put({
      '.gitignore': 'charts-local/\n',
      'src/看譜.ts': 'export const 例子 = "1,2,3,4,5,6,7,8";',
      'tests/corpus/偶像/maidata.txt': chart,
      'public/samples/偶像/maidata.txt': chart,
      'charts-local/偶像/maidata.txt': chart,
      ...library,
    });
    commit();
    push();
    return { root, git, put, commit, push, check: () => checkPublic(root) };
  }

  test('譜面在該在的地方，可以公開', () => {
    expect(makeRepo().check()).toEqual([]);
  });

  const utf16 = (text: string) => new Uint8Array(new Uint16Array([...text].map((c) => c.charCodeAt(0))).buffer);
  const zip = (files: Record<string, string>) =>
    zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));

  test.each<[string, string, string | Uint8Array]>([
    ['資料夾名字打錯', 'chart-local/偶像/maidata.txt', chart],
    ['放在根目錄', 'maidata.txt', chart],
    ['放在網站的資料夾', 'public/偶像/maidata.txt', chart],
    ['名字開頭像 tests', 'tests-old/maidata.txt', chart],
    ['寫在文件裡', 'docs/例子.md', `# 例子\n\n\`\`\`\n${bodies[0].slice(0, 600)}\n\`\`\`\n`],
    ['寫在程式裡', 'src/demo.ts', `export const demo = ${JSON.stringify(bodies[1])};`],
    ['壓縮檔', '偶像.zip', zip({ '偶像/maidata.txt': chart })],
    ['改了名字的壓縮檔', 'src/偶像.adx', zip({ '譜.txt': chart })],
    ['壓縮檔裡的壓縮檔', '全部.zip', zipSync({ '偶像.zip': zip({ 'maidata.txt': chart }) })],
    ['UTF-16', 'src/偶像.txt', utf16(chart)],
  ])('混進譜面會擋下來：%s', (_, path, content) => {
    const repo = makeRepo();
    repo.put({ [path]: content });
    expect(repo.check()).toEqual([`${path}：有譜面文字`]);
  });

  test('打不開的壓縮檔也會擋下來', () => {
    const repo = makeRepo();
    repo.put({ 'a.zip': zip({ 'maidata.txt': chart }).slice(0, 500) });
    expect(repo.check()).toEqual(['a.zip：壓縮檔打不開，看不出裡面有沒有譜面']);
  });

  test('硬把 charts-local/ 加進 git 會擋下來', () => {
    const repo = makeRepo();
    repo.git('add', '-f', 'charts-local');
    expect(repo.check()).toEqual(['charts-local/偶像/maidata.txt：有譜面文字']);
  });

  test('commit 過又刪掉的，push 之前會擋下來', () => {
    const repo = makeRepo();
    repo.put({ '別的譜.txt': other });
    const bad = repo.commit();
    rmSync(join(repo.root, '別的譜.txt'));
    repo.put({ 'README.md': '說明' });
    repo.commit();
    expect(repo.check()).toEqual([
      `別的譜.txt：有譜面文字，在 commit ${bad} 裡，要從歷史拿掉才能 push`,
    ]);
    // 已經 push 的就不再提，不然以後都部署不了
    repo.push();
    expect(repo.check()).toEqual([]);
  });

  test('官譜的 JSON 裡混進別的東西會擋下來', () => {
    const repo = makeRepo();
    repo.put({ [file(ENTRY)]: JSON.stringify({ ...ENTRY, title: bodies[0] }) });
    expect(repo.check()).toEqual([`${file(ENTRY)}：有譜面文字`]);
    repo.put({ [file(ENTRY)]: JSON.stringify({ ...ENTRY, events: [{ time: 1, position: '1' }] }) });
    expect(repo.check()).toEqual([`${file(ENTRY)}：events 不是規定的欄位`]);
  });

  test.each<[string, Record<string, string>, string]>([
    ['別種檔案', { 'public/library/說明.txt': '說明' }, '說明.txt：這裡只能放 npm run library 產生的 JSON'],
    ['裡面還有資料夾', { 'public/library/a/b.json': '{}' }, 'a/b.json：這裡只能放 npm run library 產生的 JSON'],
    ['不是 JSON', { [file(ENTRY)]: '{' }, `${ENTRY.id}.json：不是 JSON`],
    ['檔名和 id 不同', { 'public/library/x.json': json(ENTRY), 'public/library/index.json': JSON.stringify([ENTRY.id, 'x'].sort()) }, 'x.json：id 和檔名不同'],
    ['清單裡少一張', { 'public/library/index.json': '[]' }, 'index.json：和資料夾裡的檔案對不上，重跑 npm run library'],
    ['清單裡有別的東西', { 'public/library/index.json': JSON.stringify([ENTRY]) }, 'index.json：和資料夾裡的檔案對不上，重跑 npm run library'],
  ])('public/library/ 不對會擋下來：%s', (_, files, problem) => {
    const repo = makeRepo();
    repo.put(files);
    expect(repo.check()).toContain(`public/library/${problem}`);
  });

  test('還沒有官譜時也能過', () => {
    const repo = makeRepo();
    rmSync(join(repo.root, 'public/library'), { recursive: true });
    expect(repo.check()).toEqual([]);
  });
});
