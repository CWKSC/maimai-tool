import { useEffect, useReducer, useRef, useState } from 'react';
import { ask } from '../analyzer.ts';
import { fetchSamples } from '../samples.ts';
import { EMPTY, inputOf, reduce } from './book.ts';

/** 打字停多久才算（毫秒） */
const PAUSE = 250;

/** 這次貼上的譜，加上算譜、讀檔案。problems 是哪些檔案讀不了、為什麼 */
export function useBook() {
  const [book, change] = useReducer(reduce, EMPTY);
  const [problems, setProblems] = useState<string[]>([]);
  const nextId = useRef(1);
  const { id, text, isRead } = inputOf(book);

  useEffect(() => {
    if (isRead) return;
    const timer = setTimeout(async () => {
      try {
        change({ type: 'read', id, text, charts: await ask('analyzeCharts', text) });
      } catch (error) {
        setProblems([(error as Error).message]);
      }
    }, PAUSE);
    return () => clearTimeout(timer);
  }, [id, text, isRead]);

  const edit = (text: string, isWhole: boolean) => {
    setProblems([]);
    change({ type: 'edit', id: nextId.current++, text, isWhole });
  };

  /** 一份一份算，算完就先列出來 */
  const addFiles = async (files: { name: string; file: Blob }[]) => {
    setProblems([]);
    const report = (problem: string) => setProblems((all) => [...all, problem]);
    let after: number | undefined;
    for (const { name, file } of files) {
      const before = after;
      try {
        for (const text of await ask('readSources', file)) {
          const charts = await ask('analyzeCharts', text);
          if (charts.length === 0) continue;
          const id = nextId.current++;
          change({ type: 'import', id, text, charts, after });
          after = id;
        }
        if (after === before) report(`${name} 裡找不到譜面`);
      } catch (error) {
        report(`${name}：${(error as Error).message}`);
      }
    }
  };

  const addSamples = async () => {
    try {
      const files = await fetchSamples();
      await addFiles(files.map((file) => ({ name: '範例譜', file })));
    } catch (error) {
      setProblems([(error as Error).message]);
    }
  };

  return { book, change, problems, edit, addFiles, addSamples };
}
