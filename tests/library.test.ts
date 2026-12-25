import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';
import { checkEntry } from '../scripts/check-public.ts';
import { corpusFiles } from '../scripts/corpus.ts';
import { currentVersion, makeLibrary, readSong } from '../scripts/library.ts';
import { analyzeCharts } from '../src/core/analyze.ts';

const VERSION = '0123abcd';
const sourceOf = (name: string) => corpusFiles().find((file) => file.name === name)!.source;
/** 沒有筆誤的 MIT 譜，補上 &type= 當成官譜 */
const SONG = `&type=dx\n${sourceOf('as-the-shine-of-sirius')}`;
const NOTES = '(120){4}1,2,3,4,E';

describe('一份 maidata.txt', () => {
  test('數字和分析的相同，只留兩位小數，沒有別的欄位', () => {
    const { entries, problems } = readSong(SONG, VERSION);
    expect(problems).toEqual([]);
    const charts = analyzeCharts(SONG);
    expect(entries.map(({ difficulty, level }) => [difficulty, level])).toEqual([
      ['MASTER', '13'],
      ['Re:MASTER', '14+'],
    ]);
    entries.forEach((entry, i) => {
      const { events, score, timeline, sections, patterns } = charts[i];
      expect(Object.keys(entry).sort()).toEqual(
        ['id', 'title', 'type', 'difficulty', 'level', 'notes', 'score', 'timeline', 'sections']
          .concat('patternCounts', 'version')
          .sort(),
      );
      expect(entry).toMatchObject({ title: 'シリウスの輝きのように', type: 'dx', version: VERSION });
      expect(entry.notes).toBe(events.length);
      expect(entry.score.total).toBeCloseTo(score.total, 2);
      expect(entry.timeline.hop).toBe(timeline.hop);
      expect(entry.timeline.total.length).toBe(timeline.total.length);
      entry.timeline.total.forEach((value, at) => expect(value).toBeCloseTo(timeline.total[at], 2));
      expect(entry.sections.map(({ patterns }) => patterns)).toEqual(
        sections.map(({ patterns }) => patterns),
      );
      const times = (rule: string) => patterns.filter((hit) => hit.rule === rule).length;
      for (const [rule, count] of Object.entries(entry.patternCounts)) expect(count).toBe(times(rule));
      expect(Object.values(entry.patternCounts).reduce((a, b) => a + b, 0)).toBe(patterns.length);
      expect(JSON.stringify(entry)).not.toMatch(/\.\d{3}/);
    });
  });

  test('id 可以當檔名和網址', () => {
    const idOf = (title: string) =>
      readSong(`&type=std\n&title=${title}\n&lv_6=13\n&inote_6=${NOTES}`, VERSION).entries[0].id;
    expect(idOf('ウミユリ海底譚')).toBe('ウミユリ海底譚-std-Re：MASTER');
    expect(idOf('A/B? "C" #1 100%')).toBe('A／B？ ＂C＂ ＃1 100％-std-Re：MASTER');
    // 同一個字的兩種寫法（ガ 和 カ 加濁點）要得到同一個檔名
    expect(idOf('ガ'.normalize('NFD'))).toBe(idOf('ガ'.normalize('NFC')));
  });

  test.each([
    ['沒有 &type', `&title=歌\n&lv_5=13\n&inote_5=${NOTES}`, ['少了 &type=dx（DX 譜）或 &type=std（標準譜）']],
    ['&type 寫錯', `&title=歌\n&type=DX\n&lv_5=13\n&inote_5=${NOTES}`, ['少了 &type=dx（DX 譜）或 &type=std（標準譜）']],
    ['沒有曲名', `&title=\n&type=dx\n&lv_5=13\n&inote_5=${NOTES}`, ['少了 &title=']],
    ['沒有貼譜面', '&title=歌\n&type=dx\n&lv_5=13\n&inote_5=\n', ['沒有譜面，要貼在 &inote_5= 這種欄位後面']],
    ['沒有等級', `&title=歌\n&type=dx\n&inote_5=${NOTES}`, ['MASTER：level 要是等級，例如 12+']],
    [
      '看不懂的寫法',
      '&title=歌\n&type=dx\n&lv_5=13\n&inote_5=(120){4}\n1,2,1b87,\n3,9,E',
      ['MASTER：第 5 行「87」：前面少了 / 嗎？這裡沒有讀', 'MASTER：第 6 行「9」：看不出是哪個位置'],
    ],
  ])('有問題的不輸出，說明原因：%s', (_, source, problems) => {
    expect(readSong(source, VERSION)).toEqual({ entries: [], problems });
  });

  test('一張有問題，其他難度照樣輸出', () => {
    const source = `&title=歌\n&type=std\n&lv_4=10\n&inote_4=${NOTES}\n&lv_5=13\n&inote_5=(120){4}1,x,E`;
    const { entries, problems } = readSong(source, VERSION);
    expect(entries.map(({ difficulty }) => difficulty)).toEqual(['EXPERT']);
    expect(problems.length).toBe(1);
  });
});

test('算出來的數字有變，版本就不同', async () => {
  const before = currentVersion();
  expect(before).toMatch(/^[0-9a-f]{8}$/);
  // 假裝演算法改了，只有一張譜的一個數字不同
  vi.doMock('../src/core/analyze.ts', () => ({
    analyzeCharts: (source: string) =>
      analyzeCharts(source).map((chart) =>
        chart.title === 'MarbleBlue.' ? { ...chart, patterns: chart.patterns.slice(1) } : chart,
      ),
  }));
  vi.resetModules();
  const changed = await import('../scripts/library.ts');
  expect(changed.currentVersion()).not.toBe(before);
  vi.doUnmock('../src/core/analyze.ts');
});

describe('整個資料夾', () => {
  const root = mkdtempSync(join(tmpdir(), 'maimai-library-'));
  afterAll(() => rmSync(root, { recursive: true }));
  const library = join(root, 'library');
  const put = (folder: string, file: string, text: string) => {
    mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(join(root, folder, file), text);
  };
  const run = (local: string) => makeLibrary(join(root, local), library, VERSION);
  const read = (name: string) => JSON.parse(readFileSync(join(library, name), 'utf8'));
  const files = () => Object.fromEntries(
    readdirSync(library).map((name) => [name, readFileSync(join(library, name), 'utf8')]),
  );
  const song = (title: string) => `&title=${title}\n&type=std\n&lv_5=13\n&inote_5=${NOTES}`;

  test('沒有放譜時什麼都不產生', () => {
    expect(run('沒有這個資料夾')).toEqual({ entries: [], problems: [], kept: [] });
    expect(readdirSync(root)).toEqual([]);
  });

  test('一張譜一個檔案，加上 id 的清單；再跑一次完全相同', () => {
    put('一/甲', 'maidata.txt', SONG);
    put('一/乙', 'maidata.txt', song('乙'));
    put('一', '.DS_Store', 'x');
    const { entries, problems, kept } = run('一');
    expect([problems, kept]).toEqual([[], []]);
    const ids = entries.map(({ id }) => id).sort();
    expect(ids.length).toBe(3);
    expect(read('index.json')).toEqual(ids);
    expect(readdirSync(library).sort()).toEqual([...ids.map((id) => `${id}.json`), 'index.json'].sort());
    for (const entry of entries) {
      expect(read(`${entry.id}.json`)).toEqual(entry);
      expect(checkEntry(entry)).toEqual([]);
    }
    const before = files();
    run('一');
    expect(files()).toEqual(before);
  });

  test('這裡沒有原文的照舊留著，舊版的標出來', () => {
    const before = files();
    const old = { ...read('乙-std-MASTER.json'), version: 'ffffffff' };
    writeFileSync(join(library, '乙-std-MASTER.json'), JSON.stringify(old));
    put('二/丙', 'maidata.txt', song('丙'));
    const { entries, kept } = run('二');
    expect(entries.map(({ id }) => id)).toEqual(['丙-std-MASTER']);
    expect(kept).toEqual([
      'シリウスの輝きのように-dx-MASTER',
      'シリウスの輝きのように-dx-Re：MASTER',
      '乙-std-MASTER（舊版）',
    ]);
    expect(files()).toMatchObject({ ...before, 'index.json': expect.anything(), '乙-std-MASTER.json': JSON.stringify(old) });
    expect(read('index.json').length).toBe(4);
  });

  test('自己刪掉的檔案，再跑一次清單就跟著更新', () => {
    for (const id of read('index.json')) rmSync(join(library, `${id}.json`));
    expect(run('沒有這個資料夾')).toEqual({ entries: [], problems: [], kept: [] });
    expect(read('index.json')).toEqual([]);
  });

  test('重複的歌、檔名不對的，說明原因', () => {
    put('三/丁', 'maidata.txt', song('丁'));
    put('三/丁的複本', 'maidata.txt', song('丁'));
    put('三/戊', 'maidata.txt.txt', song('戊'));
    const { entries, problems } = run('三');
    expect(entries.length).toBe(1);
    expect(problems).toEqual(['丁的複本　MASTER：別的資料夾已經有同一張', '戊　裡面沒有 maidata.txt']);
  });
});
