import type { Chart } from '../types.ts';
import { parseBody } from './body.ts';
import { splitFields } from './fields.ts';

/** &inote_1 到 &inote_7 */
export const DIFFICULTIES = ['EASY', 'BASIC', 'ADVANCED', 'EXPERT', 'MASTER', 'Re:MASTER', 'UTAGE'];
/** 第一個 (BPM) 前面、沒有逗號的字：從 wiki 選取時一起複製到的標題，例如 MASTER */
const HEADING = /^[^,{]*?(?=\(\s*[\d.]+\s*\))/;

/**
 * 整份文字裡的每張譜：maidata.txt，或只有譜面本文、沒有 &title 那些欄位的文字
 * （從 wiki 複製下來就是這樣）。一個音都沒有的不算。
 */
export function parseCharts(source: string): Chart[] {
  const fields = splitFields(source);
  const value = (name: string) => fields.get(name)?.text.trim() ?? '';
  const wholeBpm = Number(value('wholebpm')) || 0;

  const charts = DIFFICULTIES.flatMap((difficulty, i): Chart[] => {
    const n = i + 1;
    const field = fields.get(`inote_${n}`);
    if (!field) return [];
    return [
      {
        title: value('title'),
        difficulty,
        level: value(`lv_${n}`),
        designer: value(`des_${n}`) || value('des'),
        ...parseBody(source, field.at, field.at + field.text.length, wholeBpm),
      },
    ];
  });
  if (!fields.size) {
    const start = HEADING.exec(source)?.[0].length ?? 0;
    const body = parseBody(source, start, source.length);
    charts.push({ title: '', difficulty: '', level: '', designer: '', ...body });
  }
  return charts.filter((chart) => chart.events.length > 0);
}
