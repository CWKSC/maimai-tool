import { useEffect, useState } from 'react';
import type { LibraryEntry } from '../../core/types.ts';

/** 官譜的分析數字，第一次打開官譜時下載，沒下載到就下次打開再試。還沒下載好是 undefined */
export function useEntries(): { entries?: LibraryEntry[]; problem?: string } {
  const [entries, setEntries] = useState<LibraryEntry[]>();
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    if (entries) return;
    let isGone = false;
    fetchEntries().then(
      (all) => isGone || setEntries(all),
      () => isGone || setProblem('官譜的數字下載不到。換到別頁再回來，會再試一次。'),
    );
    return () => {
      isGone = true;
    };
  }, []);
  return { entries, problem };
}

/** index.json 是有哪些 id，一個 id 一個檔 */
async function fetchEntries(): Promise<LibraryEntry[]> {
  const ids = await fetchJson<string[]>('index');
  return Promise.all(ids.map((id) => fetchJson<LibraryEntry>(id)));
}

async function fetchJson<T>(name: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}library/${encodeURIComponent(name)}.json`);
  if (!response.ok) throw new Error(`下載不到 ${name}`);
  return response.json();
}
