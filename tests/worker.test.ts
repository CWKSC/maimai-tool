import { beforeAll, describe, expect, test, vi } from 'vitest';
import type { ask as Ask } from '../src/analyzer.ts';
import { corpusFiles } from '../scripts/corpus.ts';
import { analyzeCharts } from '../src/core/analyze.ts';
import { assignHands } from '../src/core/hands/assign.ts';
import { findCommonMotifs } from '../src/core/patterns/motifs.ts';

/** 假的 Worker：同一個執行緒，但訊息照樣要能複製 */
let ask: typeof Ask;
let toPage = new EventTarget();
const send = (to: EventTarget, data: unknown) => {
  const copy = structuredClone(data);
  setTimeout(() => to.dispatchEvent(new MessageEvent('message', { data: copy })));
};

beforeAll(async () => {
  const toWorker = new EventTarget();
  vi.stubGlobal('addEventListener', toWorker.addEventListener.bind(toWorker));
  vi.stubGlobal('postMessage', (data: unknown) => send(toPage, data));
  await import('../src/worker.ts');
  vi.stubGlobal(
    'Worker',
    class extends EventTarget {
      constructor() {
        super();
        toPage = this;
      }
      postMessage(data: unknown) {
        send(toWorker, data);
      }
    },
  );
  ({ ask } = await import('../src/analyzer.ts'));
});

const files = corpusFiles().slice(0, 4);

describe('畫面和 Worker 的來回', () => {
  test('同時叫好幾件事，照順序回來，各自拿到自己的結果', async () => {
    const order: number[] = [];
    const results = await Promise.all(
      files.map(async ({ source }, i) => {
        const charts = await ask('analyzeCharts', source);
        order.push(i);
        return charts;
      }),
    );
    expect(order).toEqual([0, 1, 2, 3]);
    expect(results).toEqual(files.map(({ source }) => analyzeCharts(source)));
    expect(await ask('findCommonMotifs', results.flat())).toEqual(findCommonMotifs(results.flat()));
  });

  test('改手：指定的手有傳過去', async () => {
    const [{ events, hands }] = analyzeCharts(files[0].source);
    const fixed = new Map([[10, hands[10].hand === 'L' ? 'R' : 'L'] as const]);
    const changed = await ask('assignHands', events, fixed);
    expect(changed).toEqual(assignHands(events, fixed));
    expect(changed[10].margin).toBe(Infinity);
  });

  test('做不到時拿到原因，後面的事照做', async () => {
    const broken = new Blob([new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3])]);
    await expect(ask('readSources', broken)).rejects.toThrow('壓縮檔打不開，可能壞了或有密碼');
    expect(await ask('analyzeCharts', '沒有譜')).toEqual([]);
  });

  test('Worker 沒有載入，等的和之後的都要說', async () => {
    const waiting = ask('analyzeCharts', files[0].source);
    toPage.dispatchEvent(new Event('error'));
    await expect(waiting).rejects.toThrow('請重新整理');
    await expect(ask('analyzeCharts', '')).rejects.toThrow('請重新整理');
  });
});
