import { describe, expect, test } from 'vitest';
import { corpusFiles } from '../scripts/corpus.ts';
import { makeReference } from '../scripts/reference.ts';
import { turnEvent } from '../src/core/geometry.ts';
import { assignHands } from '../src/core/hands/assign.ts';
import { HOP, toCurve } from '../src/core/load/curve.ts';
import { DIMENSIONS, toLoads } from '../src/core/load/loads.ts';
import { measureLoad } from '../src/core/load/measure.ts';
import reference from '../src/core/load/reference.json' with { type: 'json' };
import { findPatterns } from '../src/core/patterns/find.ts';
import { parseCharts } from '../src/core/simai/parse.ts';
import { barLines } from '../src/core/tempo.ts';
import type { Chart, Dimension, Hand, NoteEvent, Turn } from '../src/core/types.ts';

const read = (text: string) => parseCharts(text)[0];
const measure = (chart: Chart) => {
  const hands = assignHands(chart.events);
  return measureLoad(chart, hands, findPatterns(chart, hands));
};
const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
/** 分數換回負荷，1 是參考譜的中位數。負荷很高時換不精確，所以下面只比到小數第 4 位 */
const toLoad = (score: number) => -Math.log2(1 - score / 100);
/** 有音的範圍是時間軸的第幾點到第幾點 */
const bodyOf = ({ events }: Chart) => {
  const last = Math.max(...events.map(({ time, end = time }) => end));
  return [Math.floor(events[0].time / HOP), Math.ceil(last / HOP) + 1] as const;
};

const corpus = corpusFiles().flatMap(({ name, source }) =>
  parseCharts(source).map((chart) => ({ name, chart, result: measure(chart) })),
);

describe('六個面向', () => {
  /** 每個面向加起來多少。hands 是假裝用哪隻手 */
  const sum = (text: string, hands?: Hand[]) => {
    const { events } = read(text);
    const hints = assignHands(events).map((hint, i) => ({ ...hint, hand: hands?.[i] ?? hint.hand }));
    const loads = toLoads(events, hints);
    const total = (d: Dimension) => loads.reduce((all, { parts }) => all + parts[d], 0);
    return Object.fromEntries(DIMENSIONS.map((d) => [d, Number(total(d).toFixed(6))]));
  };
  const NONE = { movement: 0, jack: 0, crossing: 0, slide: 0, sweep: 0 };

  test('慢慢的單點，一手一邊，只有密度', () => {
    expect(sum('(120){4}1,8,1,8,')).toEqual({ ...NONE, density: 4 });
  });

  test('連打：同一手 0.22 秒內再按，越快越多', () => {
    // 左手壓著 7，右手隔 0.2 秒按 4 次、隔 0.1 秒按 1 次
    const { jack, sweep } = sum('(150){8}7h[1:1]/1,1,1,1,{16}1,1,');
    expect(jack).toBeCloseTo(4 * 0.12 + 1.12);
    expect(sweep).toBe(0);
    expect(sum('(120){8}7h[1:1]/1,1,1,1,').jack).toBe(0);
  });

  test('掃鍵：一手掃過去的不算連打', () => {
    expect(sum('(160){16}1,2,3,4,')).toMatchObject({ jack: 0, sweep: 4 });
    expect(sum('(160){16}1,2,')).toMatchObject({ jack: 0, sweep: 0 });
    expect(sum('(100){8}1,2,3,4,')).toMatchObject({ sweep: 0 });
  });

  test('移動：同一手跨得越遠越多', () => {
    const near = sum('(150){8}1/8,2/7,1/8,2/7,').movement;
    const far = sum('(150){8}1/8,4/5,1/8,4/5,').movement;
    expect(near).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(2 * near);
  });

  test('交叉：站錯邊、越過另一手', () => {
    expect(sum('(120){8}1,8,', ['R', 'L']).crossing).toBe(0);
    const wrong = sum('(120){8}1,', ['L']).crossing;
    expect(wrong).toBeGreaterThan(0);
    expect(sum('(120){8}1,8,', ['L', 'R']).crossing).toBeGreaterThan(3 * wrong);
  });

  test('星星：自己算一個，等待和滑的時候按別的也算', () => {
    expect(sum('(120){8}1-5[4:1],,,,8,')).toMatchObject({ density: 3, slide: 1 });
    expect(sum('(120){8}1-5[4:1],8,,8,')).toMatchObject({ density: 4, slide: 3 });
  });

  test('星星的負荷在開始滑的時候，不是起手的時候', () => {
    const { events } = read('(120){8}1-5[4:1],,,,8,');
    expect(toLoads(events, assignHands(events)).map(({ time }) => time)).toEqual([0, 0.5, 1]);
  });
});

describe('時間軸和分數', () => {
  test('平滑後總量不變', () => {
    for (const { name, chart } of corpus) {
      const loads = toLoads(chart.events, assignHands(chart.events));
      const curve = toCurve(chart, loads, reference);
      const all = curve.actions.reduce((sum, { load }) => sum + load, 0);
      const spread = curve.total.reduce((sum, value) => sum + value * HOP, 0);
      expect(spread / all, name).toBeCloseTo(1, 9);
    }
  });

  test('整張分數是時間軸的平均，只算第一個音到最後一個音', () => {
    for (const { name, chart, result } of corpus) {
      const { timeline, score } = result;
      const mean = (values: number[]) => average(values.slice(...bodyOf(chart)).map(toLoad));
      expect(mean(timeline.total), name).toBeCloseTo(toLoad(score.total), 4);
      for (const dimension of DIMENSIONS) {
        expect(mean(timeline.parts[dimension]), name).toBeCloseTo(toLoad(score.parts[dimension]), 4);
      }
      expect(timeline.total.length, name).toBe(Math.ceil(chart.end / HOP) + 1);
      // 尖峰：九成的點不比它高
      const points = timeline.total.slice(...bodyOf(chart));
      const share = (isIn: (value: number) => boolean) => points.filter(isIn).length / points.length;
      expect(share((value) => value < score.peak), name).toBeLessThanOrEqual(0.9);
      expect(share((value) => value <= score.peak), name).toBeGreaterThan(0.9);
    }
  });

  test('前後多留空白，分數和分段都不變', () => {
    const notes = '1,8,2/7,3-7[8:1],6,5,4,3,2,1,'.repeat(6);
    const { score, sections } = measure(read(`(120){8}${notes}E`));
    const later = measure(read(`(120){1},,,{8}${notes}{1},,,,,,,,E`));
    expect(score.total).toBeGreaterThan(0);
    expect(later.score.total).toBeCloseTo(score.total, 9);
    expect(later.score.peak).toBeCloseTo(score.peak, 9);
    for (const dimension of DIMENSIONS) {
      expect(later.score.parts[dimension]).toBeCloseTo(score.parts[dimension], 9);
    }
    expect(later.sections.map(({ start }) => start - 6)).toEqual(sections.map(({ start }) => start));
    expect(later.sections.at(-1)!.score).toBeCloseTo(sections.at(-1)!.score, 9);
  });

  test('左右鏡像後，分數和切點都相同', () => {
    for (const { name, chart, result } of corpus) {
      const events = chart.events.map((event) => turnEvent(event, { rotate: 0, mirror: true }));
      const { score, sections } = measure({ ...chart, events });
      expect(score.total, name).toBeCloseTo(result.score.total, 9);
      expect(sections.map(({ start }) => start), name).toEqual(
        result.sections.map(({ start }) => start),
      );
    }
  });

  test('只有一個音、沒有音也不會壞', () => {
    const one = measure(read('(120){4},,1,E'));
    expect(one.sections.length).toBe(1);
    expect(one.score.total).toBeGreaterThan(0);
    const none = measure({ ...read('(120){4}1,E'), events: [] });
    expect(none.score).toMatchObject({ total: 0, peak: 0 });
    expect(none.sections).toEqual([]);
  });
});

describe('參考值', () => {
  test('存的和重算的相同（不同就跑 npm run reference）', () => {
    const { version, ...saved } = reference;
    expect(makeReference()).toEqual(saved);
    expect(version).toBeGreaterThan(0);
  });

  test('參考譜的中位數是 50 分，等級越高中位分數越高', () => {
    const full = corpus.filter(({ chart }) => chart.end - chart.events[0].time >= 60);
    const median = (values: number[]) =>
      values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
    expect(full.length).toBe(reference.charts);
    expect(median(full.map(({ result }) => result.score.total))).toBeCloseTo(50, 1);
    for (const dimension of DIMENSIONS) {
      expect(median(full.map(({ result }) => result.score.parts[dimension]))).toBeCloseTo(50, 1);
    }
    const byLevel = ['11', '12+', '13', '13+', '14', '14+', '15+'].map((level) =>
      median(full.filter(({ chart }) => chart.level === level).map(({ result }) => result.score.total)),
    );
    expect(byLevel).toEqual(byLevel.toSorted((a, b) => a - b));
  });
});

describe('分段', () => {
  test('測試譜：頭尾相接、切在小節線、每段 3 秒以上、平均起來就是總分', () => {
    for (const { name, chart, result } of corpus) {
      const { sections, timeline, score } = result;
      expect(sections.every(({ patterns }) => patterns.length <= 3), name).toBe(true);
      const lines = barLines(chart.tempo, chart.events[0].time, chart.end, HOP);
      const [first, last] = bodyOf(chart);
      expect(sections[0].start, name).toBe(lines[0]);
      expect(sections.at(-1)!.end, name).toBe(chart.end);
      let sum = 0;
      sections.forEach(({ start, end, score, change, hardest }, i) => {
        const [from, to] = [start, end].map((time) => Math.ceil(time / HOP - 1e-6));
        const points = timeline.total.slice(
          i > 0 ? from : first,
          i === sections.length - 1 ? last : to,
        );
        expect(average(points.map(toLoad)), name).toBeCloseTo(toLoad(score), 4);
        sum += points.length * toLoad(score);
        expect(change, name).toBeCloseTo(i > 0 ? score - sections[i - 1].score : 0, 9);
        expect(lines, name).toContain(start);
        expect(lines, name).toContain(hardest);
        expect(hardest >= start && hardest < end, name).toBe(true);
        if (i > 0) expect(start, name).toBe(sections[i - 1].end);
        if (sections.length > 1) expect(end - start, name).toBeGreaterThan(3 - 1e-6);
      });
      expect(sum / (last - first), name).toBeCloseTo(toLoad(score.total), 4);
    }
  });

  const QUIET = '{4}1,8,2,7,';
  const BUSY = '{16}1,8,2,7,3,6,4,5,3,5,2,6,1,7,4,8,';

  test('切在變難、變簡單的那條小節線', () => {
    const text = `(120)${QUIET.repeat(8)}${BUSY.repeat(8)}${QUIET.repeat(8)}E`;
    const { sections } = measure(read(text));
    expect(sections.map(({ start }) => start)).toEqual([0, 16, 32]);
    expect(sections[1].change).toBeGreaterThan(10);
    expect(sections[2].change).toBeLessThan(-10);
  });

  test('BPM 會變時，也切在小節線', () => {
    const text = `(120)${QUIET.repeat(6)}(200)${BUSY.repeat(10)}(90)${QUIET.repeat(6)}E`;
    const starts = measure(read(text)).sections.map(({ start }) => start);
    expect(starts.map((start) => Number(start.toFixed(6)))).toEqual([0, 12, 24]);
  });

  test('第一個音在小節線上，就從那裡開始', () => {
    for (const bpm of [113, 137, 151, 173, 187, 199, 211, 233]) {
      const chart = read(`(${bpm}){1},,,,,,,${QUIET.repeat(4)}E`);
      expect(measure(chart).sections[0].start, `${bpm}`).toBeCloseTo(chart.events[0].time, 9);
    }
  });

  test('幾秒的難點也切得出來', () => {
    const text = `(120)${QUIET.repeat(8)}${BUSY.repeat(3)}${QUIET.repeat(8)}E`;
    expect(measure(read(text)).sections.map(({ start }) => start)).toEqual([0, 16, 22]);
  });

  test('沒有起伏、只差一點點，就不切', () => {
    expect(measure(read(`(120)${QUIET.repeat(30)}E`)).sections.length).toBe(1);
    expect(measure(read(`(120)${BUSY.repeat(30)}E`)).sections.length).toBe(1);
    const more = '{8}1,8,2,7,1,,2,,'.repeat(15);
    expect(measure(read(`(120)${QUIET.repeat(15)}${more}E`)).sections.length).toBe(1);
  });

  test('BPM 特別快，好幾小節擠在一起，也不會壞', () => {
    for (const bpm of [700, 9999, 1e9]) {
      const chart = read(`(${bpm}){1}${'1,8,'.repeat(200)}1h[#9],(120)${QUIET.repeat(8)}E`);
      const lines = barLines(chart.tempo, 0, chart.end, HOP);
      expect(lines.every((line, i) => i === 0 || line - lines[i - 1] > HOP - 1e-6)).toBe(true);
      for (const { score, change, hardest } of measure(chart).sections) {
        expect([score, change, hardest].every(Number.isFinite)).toBe(true);
      }
    }
  });

  test('最難的小節：前一段比較難，也不會滲過來', () => {
    const text = `(120)${BUSY.repeat(8)}${QUIET.repeat(5)}{8}1,8,2,7,3,6,2,7,${QUIET.repeat(2)}E`;
    const { sections } = measure(read(text));
    expect(sections.map(({ start }) => start)).toEqual([0, 16]);
    expect(sections[1].hardest).toBe(26);
  });

  test('最難的小節：BPM 特別快的一小節只有一個音，不算最難', () => {
    const text = `(120)${QUIET.repeat(4)}(960){1}1,(120)${QUIET.repeat(4)}{8}1,8,2,7,3,6,2,7,E`;
    expect(measure(read(text)).sections.map(({ hardest }) => hardest)).toEqual([16.25]);
  });

  test('主要配置：占最久的在前面', () => {
    const text = `(160){16}${'1,2,3,4,5,6,7,8,'.repeat(8)}${'3,4,3,4,3,4,,,'.repeat(2)}E`;
    expect(measure(read(text)).sections[0].patterns.slice(0, 2)).toEqual(['轉圈', '交互']);
  });
});

describe('和前面哪一段相同', () => {
  const TURNS: Turn[] = [false, true].flatMap((mirror) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((rotate) => ({ rotate, mirror })),
  );
  const BUSY = '{16}1,4,2,7,5,8,3,6,1,5,2,8,4,7,3,5,'.repeat(8);
  const QUIET = '{4}1,8,2,7,'.repeat(6);
  /** 一段難的、一段簡單的，再把難的那段轉過方向、改掉幾個音，接在後面 */
  const build = (turn: Turn, isChanged: (i: number) => boolean) => {
    const chart = read(`(120)${BUSY}${QUIET}E`);
    const later = chart.end;
    const copy = read(`(120)${BUSY}E`).events.map((event, i): NoteEvent => {
      const changed = isChanged(i) ? turnEvent(event, { rotate: 3, mirror: false }) : event;
      return { ...turnEvent(changed, turn), time: event.time + later, beat: event.beat + later * 2 };
    });
    return { ...chart, events: [...chart.events, ...copy], end: later + 16 };
  };

  test.each(TURNS)('轉 $rotate 格、鏡像 $mirror', (turn) => {
    const { sections } = measure(build(turn, () => false));
    expect(sections.map(({ sameAs }) => sameAs)).toEqual([
      undefined,
      undefined,
      { section: 0, ...turn, share: 1 },
    ]);
  });

  test('改掉三分之一的音還認得出來，改掉八成就不算', () => {
    const turn = { rotate: 2, mirror: true };
    const last = (isChanged: (i: number) => boolean) =>
      measure(build(turn, isChanged)).sections.at(-1)!.sameAs;
    expect(last((i) => i % 3 === 0)).toMatchObject({ section: 0, ...turn });
    expect(last((i) => i % 3 === 0)!.share).toBeCloseTo(2 / 3, 1);
    // 換掉的音各轉不同的格數，才不會剛好又是同一段
    const chart = build(turn, () => false);
    const events = chart.events.map((event, i) =>
      event.time >= chart.end - 16 && i % 5 > 0
        ? turnEvent(event, { rotate: 1 + ((i * i) % 7), mirror: false })
        : event,
    );
    expect(measure({ ...chart, events }).sections.at(-1)!.sameAs).toBeUndefined();
  });

  test('不到 8 步的太短，不算', () => {
    const text = (slow: string) => `(120){2}${slow}${BUSY}{2}${slow}E`;
    const last = (slow: string) => measure(read(text(slow))).sections.at(-1)!.sameAs;
    expect(last('1,8,2,7,1,8,2,')).toBeUndefined();
    expect(last('1,8,2,7,1,8,2,7,')).toMatchObject({ section: 0, share: 1 });
  });
});
