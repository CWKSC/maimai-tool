import { GRID, spell, TURNS } from '../patterns/spell.ts';
import { toSteps } from '../steps.ts';
import type { Chart, Section } from '../types.ts';

/** 至少幾成的音、幾步相同，才說是同一段。再少就可能是巧合（plan.md 有對照的數字） */
const LEAST_SHARE = 0.3;
const LEAST_STEPS = 8;

/** 和前面某一段、轉同一個方向、差同樣幾拍時，有幾步、幾個音相同 */
interface Match {
  section: number;
  turn: number;
  shift: number;
  steps: number;
  notes: number;
}

/**
 * 每一段和前面哪一段相同，沒有就是 undefined。把兩段照拍子對齊，數有幾成的音
 * 轉同一個方向後一樣，所以中間改過幾個音也認得出來。
 */
export function findSame(chart: Chart, sections: { start: number }[]): Section['sameAs'][] {
  const [{ codes }] = spell([chart]);
  const steps = toSteps(chart.events).map(({ time, beat, events }) => ({
    section: sections.findLastIndex(({ start }) => time >= start - 1e-6),
    tick: Math.round(beat * GRID),
    notes: events.length,
  }));
  const matches = sections.map(() => new Map<number, Match>());
  /** 前面的步，照「轉過後的代號、在一拍裡的位置」放 */
  const earlier = new Map<number, { section: number; turn: number; beat: number }[]>();

  steps.forEach(({ section, tick, notes }, step) => {
    const beat = Math.floor(tick / GRID);
    const keyOf = (code: number) => code * GRID + (tick % GRID);
    for (const { section: other, turn, beat: before } of earlier.get(keyOf(codes[0][step])) ?? []) {
      if (other === section) continue;
      const shift = beat - before;
      const key = (shift * TURNS.length + turn) * sections.length + other;
      const match = matches[section].get(key) ?? { section: other, turn, shift, steps: 0, notes: 0 };
      match.steps++;
      match.notes += notes;
      matches[section].set(key, match);
    }
    codes.forEach((turned, turn) => {
      const key = keyOf(turned[step]);
      if (!earlier.has(key)) earlier.set(key, []);
      earlier.get(key)!.push({ section, turn, beat });
    });
  });

  return sections.map((_, section) => {
    const own = steps.filter((step) => step.section === section);
    const size = count(own);
    let best: Section['sameAs'];
    for (const match of matches[section].values()) {
      const least = Math.max(LEAST_SHARE, best?.share ?? 0);
      if (match.steps < LEAST_STEPS || match.notes < least * size) continue;
      // 也要除以前面那段的音數，不然稀疏的段落會被當成密集段落的一部分
      const [from, to] = [own[0].tick, own.at(-1)!.tick].map((tick) => tick - match.shift * GRID);
      const other = steps.filter(
        (step) => step.section === match.section && step.tick >= from && step.tick <= to,
      );
      const share = match.notes / Math.max(size, count(other));
      if (share < least || share === best?.share) continue;
      best = { section: match.section, ...TURNS[match.turn], share };
    }
    return best;
  });
}

function count(steps: { notes: number }[]): number {
  return steps.reduce((sum, { notes }) => sum + notes, 0);
}
