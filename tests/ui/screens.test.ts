import { type ComponentType, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { corpusFiles } from '../../scripts/corpus.ts';
import { analyzeCharts } from '../../src/core/analyze.ts';
import { actionsOf } from '../../src/core/hands/actions.ts';
import type { LibraryEntry } from '../../src/core/types.ts';
import { Analysis } from '../../src/ui/analysis/Analysis.tsx';
import { Disc } from '../../src/ui/analysis/Disc.tsx';
import { Stage } from '../../src/ui/analysis/player/Stage.tsx';
import { Unrolled } from '../../src/ui/analysis/Unrolled.tsx';
import { HEAD } from '../../src/ui/analysis/usePane.ts';
import { type Book, EMPTY, reduce, type Sheet, sheetsOf } from '../../src/ui/book.ts';
import { Entry } from '../../src/ui/library/Entry.tsx';

const nothing = () => {};

/** 畫成 HTML，裡面不能有算壞的數字。name 是失敗時要說哪一張 */
function draw<Props extends object>(name: string, component: ComponentType<Props>, props: Props) {
  const html = renderToStaticMarkup(createElement(component, props));
  const at = html.search(/NaN|undefined|Infinity|\[object/);
  expect(at < 0 ? '' : html.slice(Math.max(0, at - 60), at + 20), name).toBe('');
  return html;
}

const books = corpusFiles().map(({ source: text }): Book => {
  return reduce(EMPTY, { type: 'import', id: 1, text, charts: analyzeCharts(text) });
});
const sheets = books.flatMap(sheetsOf);

describe('101 張譜的每一頁都畫得出來', () => {
  test('分析', () => {
    const more = { visit: 0, onSwitch: nothing, onFix: nothing, onText: nothing, onPaste: nothing };
    for (const sheet of sheets) draw(sheet.title, Analysis, { sheet, sheets: [sheet], ...more });
  });

  test('整張展開圖，和每一段最難那一拍的圓盤', () => {
    const scale = 156;
    const more = {
      scale,
      width: 640,
      first: -HEAD,
      beat: 0,
      selected: 0,
      isNarrow: false,
      isPlaying: true,
      lineRef: { current: null },
      onDrag: nothing,
      paneRef: nothing,
      onScroll: nothing,
      onKeyDown: nothing,
      onSelect: nothing,
      onZoom: nothing,
    };
    for (const { title, chart } of sheets) {
      const { events, hands, sections } = chart;
      const actions = actionsOf(events, hands);
      const last = sections.at(-1)!.end * scale + 1;
      const fixed = new Map([[0, hands[0].hand]]);
      const moved = new Set(events.keys());
      const html = draw(title, Unrolled, { chart, hands, actions, last, fixed, moved, ...more });
      // 除了滑的那一筆，每個音都有自己的形狀
      const notes = events.filter(({ kind }) => kind !== 'slide').length;
      expect(html.match(/shape/g)!.length, title).toBeGreaterThanOrEqual(notes);
      for (const { hardest: from } of sections) {
        draw(title, Disc, { events, hands, actions, from, to: from + 0.5 });
      }
    }
  });

  test('播放中的圓盤，每一段播幾個時間點', () => {
    for (const { title, chart } of sheets) {
      const { events, hands, sections } = chart;
      for (const { start, hardest } of sections) {
        for (const time of [start, hardest + 0.1, hardest + 0.77]) {
          draw(title, Stage, { events, hands, time, lead: 0.6 });
        }
      }
    }
  });

  test('官譜', () => {
    for (const { title, chart } of sheets) draw(title, Entry, { entry: toEntry(chart) });
  });
});

function toEntry({ title, difficulty, level, events, ...chart }: Sheet['chart']): LibraryEntry {
  const { score, timeline, sections } = chart;
  const more = { id: title, type: 'dx' as const, version: '', patternCounts: {} };
  return { title, difficulty, level, notes: events.length, score, timeline, sections, ...more };
}

describe('會叫 Worker 的頁', () => {
  beforeAll(() => {
    vi.stubGlobal('Worker', EventTarget);
  });

  test('貼譜：第一次來，和每一處看不懂的寫法', async () => {
    const { Paste } = await import('../../src/ui/paste/Paste.tsx');
    const more = {
      problems: [],
      isDragging: false,
      onEdit: nothing,
      onName: nothing,
      onFiles: nothing,
      onSamples: nothing,
      onOpen: nothing,
    };
    expect(draw('沒有譜', Paste, { book: EMPTY, ...more })).toContain('用範例譜看看');
    const counts = books.map((book) => {
      const [{ title }] = sheetsOf(book);
      const html = draw(title, Paste, { book, ...more });
      const marks = [...html.matchAll(/<mark>(.*?)<\/mark>/g)].map(([, text]) => text);
      const diagnostics = sheetsOf(book).flatMap(({ chart }) => chart.diagnostics);
      expect(marks, title).toHaveLength(diagnostics.length);
      expect(marks, title).not.toContain('');
      return marks.length;
    });
    expect(Math.max(...counts)).toBeGreaterThan(0);
  });

  test('比較：沒有譜、一張到很多張', async () => {
    const { Compare } = await import('../../src/ui/compare/Compare.tsx');
    for (const size of [0, 1, 2, 4, 9]) {
      const some = sheets.slice(0, size);
      const html = draw(`${size} 張`, Compare, { sheets: some, onOpen: nothing, onPaste: nothing });
      expect(html.match(/把 [A-D] 拿掉/g) ?? []).toHaveLength(Math.min(size, 4));
    }
  });
});
