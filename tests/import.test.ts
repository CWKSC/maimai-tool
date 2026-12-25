import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../scripts/corpus.ts';
import { analyzeCharts } from '../src/core/analyze.ts';
import { readSources } from '../src/files.ts';
import { SAMPLES } from '../src/samples.ts';

const CHART = '&title=歌\n&lv_5=13\n&inote_5=(120){4}1,2,3,4,E';
const OTHER = '&title=另一首\n&inote_4=(150){8}5,6,7,8,E';

describe('讀檔案', () => {
  const zip = (files: Record<string, string>) =>
    new Blob([
      zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))),
    ]);

  test('文字檔：去掉 BOM，換行一律是 \\n', async () => {
    expect(await readSources(new Blob([CHART]))).toEqual([CHART]);
    const windows = `\uFEFF${CHART.replaceAll('\n', '\r\n')}`;
    expect(await readSources(new Blob([windows]))).toEqual([CHART]);
  });

  test('不是 UTF-8 的，曲名是亂碼，譜面照算', async () => {
    const shiftJis = [strToU8('&title='), new Uint8Array([0x89, 0xcc]), strToU8(CHART.slice(8))];
    const [source] = await readSources(new Blob(shiftJis));
    const [chart] = analyzeCharts(source);
    const [expected] = analyzeCharts(CHART);
    expect(chart.title).not.toBe('歌');
    expect(chart.level).toBe('13');
    expect(chart.events.map(({ position, time }) => [position, time])).toEqual(
      expected.events.map(({ position, time }) => [position, time]),
    );
  });

  test.each([
    ['一首歌', { 'maidata.txt': CHART, 'track.mp3': 'x', 'bg.jpg': 'x' }, [CHART]],
    ['好幾首', { 'a/maidata.txt': CHART, 'b/maidata.txt': OTHER, 'b/pv.mp4': 'x' }, [CHART, OTHER]],
    [
      '收藏',
      { 'levels/a/maidata.txt': CHART, 'collection-info/manifest.json': '{"a":[1,2,3]}' },
      [CHART],
    ],
    ['Windows 的資料夾寫法和大寫', { 'a\\MAIDATA.TXT': CHART }, [CHART]],
    ['macOS 多塞的檔案不算', { 'a/maidata.txt': CHART, '__MACOSX/a/._maidata.txt': 'x' }, [CHART]],
    ['沒有譜', { 'a/readme.txt': CHART, 'a/maidata.txt.bak': CHART }, []],
  ])('壓縮檔：%s', async (_, files, sources) => {
    expect(await readSources(zip(files as Record<string, string>))).toEqual(sources);
  });

  test('壞掉的壓縮檔要說原因', async () => {
    const whole = await zip({ 'maidata.txt': CHART.repeat(50) }).arrayBuffer();
    await expect(readSources(new Blob([whole.slice(0, 80)]))).rejects.toThrow('壓縮檔打不開');
  });

  test('圖片、音源、空的檔案沒有譜面', async () => {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0]);
    expect(await readSources(new Blob([jpg]))).toEqual([]);
    expect(analyzeCharts((await readSources(new Blob([])))[0])).toEqual([]);
  });

  test('讀不到的（例如資料夾）要說怎麼辦', async () => {
    const folder = { arrayBuffer: () => Promise.reject(new Error('NotFound')) } as unknown as Blob;
    await expect(readSources(folder)).rejects.toThrow('maidata.txt');
  });
});

describe('範例譜', () => {
  const folder = join(import.meta.dirname, '../public/samples');

  test('和 tests/corpus 的相同，授權聲明也在', () => {
    const corpus = new Map(corpusFiles().map(({ name, source }) => [name, source]));
    expect(readdirSync(folder).sort()).toEqual(['LICENSE.md', ...SAMPLES].sort());
    for (const name of SAMPLES) {
      expect(readFileSync(join(folder, name, 'maidata.txt'), 'utf8')).toBe(corpus.get(name));
    }
    const license = (at: string) => readFileSync(join(import.meta.dirname, at, 'LICENSE.md'), 'utf8');
    expect(license('../public/samples')).toBe(license('corpus'));
  });
});
