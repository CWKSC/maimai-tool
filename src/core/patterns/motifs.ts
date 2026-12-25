import { turnEvent } from '../geometry.ts';
import { toSteps } from '../steps.ts';
import type { Chart, CommonMotif, Motif, NoteEvent, Turn } from '../types.ts';

/** 一個配置最多幾步 */
const LONGEST = 64;
/** 最少幾步。再短就多半是巧合，跨譜時更容易撞到（plan.md 有對照的數字） */
const SHORTEST = 6;
const SHORTEST_COMMON = 8;
/** 間隔算到 1/48 拍 */
const GRID = 48;

/** 16 種轉法，越前面越單純。第一個是不轉 */
const TURNS: Turn[] = [false, true].flatMap((mirror) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((rotate) => ({ rotate, mirror })),
);

/** 一張譜的每一步。同樣的音是同一個代號，不管 break、EX 和長度 */
interface Spelled {
  chart: number;
  times: number[];
  /** 和前一步的間隔 */
  gaps: number[];
  /** 每種轉法一列，每步一個代號 */
  codes: number[][];
}

/** 從第 from 步開始的一段。codes 是代表那一種轉法的代號 */
interface Start {
  from: number;
  spelled: Spelled;
  codes: number[];
}

/** 一張譜裡重複出現的配置，轉方向、左右鏡像都算同一個 */
export function findMotifs(chart: Chart): Motif[] {
  return findRepeats([chart], SHORTEST, 1).map(({ size, places }) => ({
    size,
    places: places.map(({ chart: _, ...place }) => place),
  }));
}

/** 幾張譜的共通配置，至少出現在兩張裡 */
export function findCommonMotifs(charts: Chart[]): CommonMotif[] {
  return findRepeats(charts, SHORTEST_COMMON, 2);
}

/**
 * 把每個起點往後的音轉成「代表」（16 種轉法裡代號最小的），再照代表排序，
 * 這樣開頭相同的一定排在一起。然後從最長的開始挑，挑過的音不再重複算。
 */
function findRepeats(charts: Chart[], shortest: number, leastCharts: number): CommonMotif[] {
  const starts = spell(charts).flatMap((spelled) =>
    spelled.times.map((_, from) => ({ from, spelled, codes: canonical(spelled, from) })),
  );
  starts.sort(compare);
  /** 和排在前一個的相同幾步 */
  const same = starts.map((start, i) => (i > 0 ? sameSteps(starts[i - 1], start) : 0));
  const used = charts.map(() => new Set<number>());
  const motifs: CommonMotif[] = [];

  for (let size = LONGEST; size >= shortest; size--) {
    const groups: Start[][] = [];
    starts.forEach((start, i) => {
      if (same[i] < size) groups.push([]);
      groups.at(-1)!.push(start);
    });
    const candidates = groups
      .filter((group) => group.length > 1 && isMoving(group[0], size))
      .map((group) => group.sort(byPlace))
      .sort((a, b) => b.length - a.length || byPlace(a[0], b[0]));
    for (const group of candidates) {
      const places = group.filter(({ from, spelled }) => {
        const taken = used[spelled.chart];
        for (let i = from; i < from + size; i++) if (taken.has(i)) return false;
        // 先佔住，同一組裡重疊的就不會再選
        for (let i = from; i < from + size; i++) taken.add(i);
        return true;
      });
      if (places.length > 1 && new Set(places.map((p) => p.spelled.chart)).size >= leastCharts) {
        motifs.push({ size, places: places.map((place) => describe(places[0], place, size)) });
        continue;
      }
      for (const { from, spelled } of places) {
        for (let i = from; i < from + size; i++) used[spelled.chart].delete(i);
      }
    }
  }
  return motifs;
}

function spell(charts: Chart[]): Spelled[] {
  /** 一步的音 → 每種轉法的代號 */
  const known = new Map<string, number[]>();
  const codes = new Map<string, number>();
  const codeOf = (text: string) => {
    if (!codes.has(text)) codes.set(text, codes.size);
    return codes.get(text)!;
  };
  return charts.map(({ events }, chart) => {
    const steps = toSteps(events);
    const turned = steps.map((step) => {
      const notes = step.events.map((i) => events[i]);
      const text = write(notes);
      if (!known.has(text)) {
        known.set(
          text,
          TURNS.map((turn) => codeOf(write(notes.map((note) => turnEvent(note, turn))))),
        );
      }
      return known.get(text)!;
    });
    return {
      chart,
      times: steps.map(({ time }) => time),
      gaps: steps.map(({ beat }, i) => Math.round((beat - (steps[i - 1]?.beat ?? 0)) * GRID)),
      codes: TURNS.map((_, turn) => turned.map((step) => step[turn])),
    };
  });
}

function write(notes: NoteEvent[]): string {
  return notes
    .map(({ position, kind, path = [] }) => {
      return position + kind + path.map(({ shape, via = '', to }) => shape + via + to).join('');
    })
    .sort()
    .join('/');
}

/** 從第 from 步往後，哪一種轉法的代號最小。比到只剩一種為止 */
function canonical({ codes }: Spelled, from: number): number[] {
  let left = codes;
  const end = Math.min(from + LONGEST, codes[0].length);
  for (let i = from; i < end && left.length > 1; i++) {
    const least = Math.min(...left.map((turned) => turned[i]));
    left = left.filter((turned) => turned[i] === least);
  }
  return left[0];
}

/** 從頭開始有幾步相同，最多 LONGEST */
function sameSteps(a: Start, b: Start): number {
  const most = Math.min(LONGEST, a.codes.length - a.from, b.codes.length - b.from);
  let count = 0;
  while (
    count < most &&
    a.codes[a.from + count] === b.codes[b.from + count] &&
    (count === 0 || a.spelled.gaps[a.from + count] === b.spelled.gaps[b.from + count])
  ) {
    count++;
  }
  return count;
}

function compare(a: Start, b: Start): number {
  const count = sameSteps(a, b);
  if (count === LONGEST) return 0;
  const [i, j] = [a.from + count, b.from + count];
  if (i === a.codes.length || j === b.codes.length) {
    return a.codes.length - i - (b.codes.length - j);
  }
  const gap = count > 0 ? a.spelled.gaps[i] - b.spelled.gaps[j] : 0;
  return gap || a.codes[i] - b.codes[j];
}

function byPlace(a: Start, b: Start): number {
  return a.spelled.chart - b.spelled.chart || a.from - b.from;
}

/** 至少有兩種不同的步。一直按同一個鍵不算配置 */
function isMoving({ codes, from }: Start, size: number): boolean {
  for (let i = from + 1; i < from + size; i++) if (codes[i] !== codes[from]) return true;
  return false;
}

/** 一處的時間，和第一處要怎麼轉才會變成它 */
function describe(first: Start, { from, spelled }: Start, size: number) {
  const turn = TURNS.findIndex((_, t) => {
    for (let i = 0; i < size; i++) {
      if (first.spelled.codes[t][first.from + i] !== spelled.codes[0][from + i]) return false;
    }
    return true;
  });
  return {
    chart: spelled.chart,
    start: spelled.times[from],
    end: spelled.times[from + size - 1],
    ...TURNS[turn],
  };
}
