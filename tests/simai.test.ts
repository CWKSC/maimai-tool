import { describe, expect, test } from 'vitest';
import { parseCharts } from '../src/core/simai/parse.ts';
import type { NoteEvent } from '../src/core/types.ts';

const read = (text: string) => parseCharts(text)[0];
/** 放在 120 BPM（一拍 0.5 秒）的第 0 秒 */
const readCell = (text: string) => read(`(120){4}${text},E`);
const round = (seconds: number) => Number(seconds.toFixed(6));

/** 把音寫成一行：位置 種類 旗標 @時間 開始滑~結束 路線 */
function brief(event: NoteEvent): string {
  const { time, slideStart, end, path = [] } = event;
  return [
    event.position,
    event.kind,
    event.star && 'star',
    event.break && 'break',
    event.ex && 'ex',
    time && `@${round(time)}`,
    end && `${slideStart === undefined ? '' : round(slideStart)}~${round(end)}`,
    ...path.map(({ from, shape, via = '', to }) => `${from}${shape}${via}${to}`),
  ]
    .filter(Boolean)
    .join(' ');
}

// 出自官方規格 https://w.atwiki.jp/simai/pages/1003.html ，秒數照那裡的說明手算
describe('規格例句', () => {
  test.each([
    ['1', '1 tap'],
    ['5', '5 tap'],
    ['1b', '1 tap break'],
    ['5b', '5 tap break'],

    ['5h[2:1]', '5 hold ~1'],
    ['4h[#5.678]', '4 hold ~5.678'],
    ['4h[150#2:1]', '4 hold ~0.8'],
    ['5hb[2:1]', '5 hold break ~1'],
    ['5bh[2:1]', '5 hold break ~1'],
    ['3h[1:1]', '3 hold ~2'],

    ['1-4[8:3]', '1 tap star', '1 slide 0.5~1.25 1-4'],
    ['1-4[160#8:3]', '1 tap star', '1 slide 0.375~0.9375 1-4'],
    ['1-4[160#2]', '1 tap star', '1 slide 0.375~2.375 1-4'],
    ['1-4[3##1.5]', '1 tap star', '1 slide 3~4.5 1-4'],
    ['1-4[3##8:3]', '1 tap star', '1 slide 3~3.75 1-4'],
    ['1-4[3##160#8:3]', '1 tap star', '1 slide 3~3.5625 1-4'],
    ['1V35[8:3]', '1 tap star', '1 slide 0.5~1.25 1V35'],
    ['1-4[8:3]b', '1 tap star', '1 slide break 0.5~1.25 1-4'],
    ['1-4[4:3]*-6[8:5]', '1 tap star', '1 slide 0.5~2 1-4', '1 slide 0.5~1.75 1-6'],
    ['1-4q7-2[1:2]', '1 tap star', '1 slide 0.5~4.5 1-4 4q7 7-2'],
    ['1-4[2:1]q7[2:1]-2[1:1]', '1 tap star', '1 slide 0.5~4.5 1-4 4q7 7-2'],

    ['B1', 'B1 touch'],
    ['D4', 'D4 touch'],
    ['C', 'C touch'],
    ['C1', 'C touch'],
    ['C2', 'C touch'],
    ['Ch[4:3]', 'C touchhold ~1.5'],
    ['B7f', 'B7 touch'],
    ['Chf[1:2]', 'C touchhold ~4'],
    ['Cfh[1:2]', 'C touchhold ~4'],

    ['1/8h[2:1]', '1 tap', '8 hold ~1'],
    ['8h[2:1]/1', '8 hold ~1', '1 tap'],
    [
      '1-4[8:1]/2-6[8:1]',
      '1 tap star',
      '1 slide 0.5~0.75 1-4',
      '2 tap star',
      '2 slide 0.5~0.75 2-6',
    ],
    ['12', '1 tap', '2 tap'],

    ['1x', '1 tap ex'],
    ['3hx[2:1]', '3 hold ex ~1'],
    ['5bx', '5 tap break ex'],
    ['7bxh[2:1]', '7 hold break ex ~1'],

    ['1$', '1 tap star'],
    ['1$$', '1 tap star'],
    ['1-5[8:1]', '1 tap star', '1 slide 0.5~0.75 1-5'],
    ['1@-5[8:1]', '1 tap', '1 slide 0.5~0.75 1-5'],
    ['1?-5[2:1]', '1 slide 0.5~1.5 1-5'],
    ['1!-5[2:1]', '1 slide 0.5~1.5 1-5'],

    ['1`2', '1 tap', '2 tap @0.001'],
    ['1`2`3/4', '1 tap', '2 tap @0.001', '3 tap @0.002', '4 tap @0.002'],
  ])('%s', (text, ...expected) => {
    const chart = readCell(text);
    expect(chart.events.map(brief)).toEqual(expected);
    expect(chart.diagnostics).toEqual([]);
  });

  test.each(['-', '>', '<', '^', 'v', 'p', 'q', 's', 'z', 'pp', 'qq', 'w'])('形狀 %s', (shape) => {
    expect(readCell(`1${shape}4[8:3]`).events[1].path).toEqual([{ shape, from: 1, to: 4 }]);
  });

  test.each(['3h', 'Ch'])('%s 沒寫長度，等於 [1280:1]', (text) => {
    expect(readCell(text).events[0].end).toBe(readCell(`${text}[1280:1]`).events[0].end);
  });

  test('一格多長', () => {
    const second = (text: string) => read(text).events[1].time;
    expect(second('(174){16}1,2,E')).toBeCloseTo(0.08620689655, 10);
    expect(second('(120){2}1,2,E')).toBe(1);
    expect(second('(120){#0.35}1,2,E')).toBe(0.35);
    expect(second('(120.5){4}1,2,E')).toBeCloseTo(60 / 120.5, 10);
    expect(read('(174){4}5h[2:1],E').events[0].end).toBeCloseTo(0.68965517241, 10);
  });

  test('空白、換行、Tab 都不算', () => {
    expect(read('( 120 )\n{ 4 }\t1 - 4 [ 8 : 3 ]\n/ 5 , E').events.map(brief)).toEqual(
      readCell('1-4[8:3]/5').events.map(brief),
    );
  });

  test('E 之後不讀，E1 到 E8 是觸碰', () => {
    const chart = read('(60){4}E1,E8,E\n1,2,');
    expect(chart.events.map(brief)).toEqual(['E1 touch', 'E8 touch @1']);
    expect(chart.end).toBe(2);
  });
});

describe('真的譜檔會出現的寫法', () => {
  test.each([
    ['1-5b[8:1]', '1 tap star', '1 slide break 0.5~0.75 1-5'],
    ['1b-5[8:1]', '1 tap star break', '1 slide 0.5~0.75 1-5'],
    ['A1h[2:1]f', 'A1 touchhold ~1'],
    ['3h[2:1]b', '3 hold break ~1'],
    ['1/', '1 tap'],
    ['1||註解, 2, E\n/3', '1 tap', '3 tap'],
    ['<HS*1.5>1', '1 tap'],
    ['<SV*0.5>1<5[8:1]', '1 tap star', '1 slide 0.5~0.75 1<5'],
  ])('%s', (text, ...expected) => {
    const chart = readCell(text);
    expect(chart.events.map(brief)).toEqual(expected);
    expect(chart.diagnostics).toEqual([]);
  });

  test('中途換 BPM 和分拍', () => {
    const chart = read('(120){4}1,1,(60)1,{8}1,(60)1,(240){#0.5}1,{4}1,E');
    expect(chart.events.map((event) => event.time)).toEqual([0, 0.5, 1, 2, 2.5, 3, 3.5]);
    expect(chart.events.map((event) => event.beat)).toEqual([0, 1, 2, 3, 3.5, 4, 6]);
    expect(chart.tempo).toEqual([
      { time: 0, beat: 0, bpm: 120 },
      { time: 1, beat: 2, bpm: 60 },
      { time: 3, beat: 4, bpm: 240 },
    ]);
  });

  test('從 wiki 複製時連標題一起選到', () => {
    const source = 'MASTER\n(120.0){4}\n5hx[2:1],\n2,E\n\n';
    const { events, diagnostics } = read(source);
    expect(events.map(brief)).toEqual(['5 hold ex ~1', '2 tap @0.5']);
    expect(events[0].at).toBe(source.indexOf('5hx'));
    expect(diagnostics).toEqual([]);
    expect(read('{8}(120)1,2,E').events[1].time).toBe(0.25);
  });

  test('分拍寫在音的後面，從那一格就開始算', () => {
    expect(read('(120){4}1{8},2,E').events[1].time).toBe(0.25);
  });
});

describe('看不懂的寫法', () => {
  test.each([
    // 少了 /：讀前面，後面不猜
    ['4h[8:1]87', ['4 hold ~0.25'], '87', '前面少了 / 嗎？這裡沒有讀'],
    ['1b3', ['1 tap break'], '3', '前面少了 / 嗎？這裡沒有讀'],
    ['1-4[8:3]5', ['1 tap star', '1 slide 0.5~1.25 1-4'], '5', '前面少了 / 嗎？這裡沒有讀'],
    ['1[8:1]', ['1 tap'], '[8:1]', '看不懂這幾個字'],
    // 星星看不懂，星星頭還是照算
    ['1-4', ['1 tap star'], '-4', '星星沒有寫時長'],
    ['1-4[8]', ['1 tap star'], '-4[8]', '看不懂這個長度'],
    ['1-4[8:3', ['1 tap star'], '-4[8:3', '長度少了 ]'],
    ['1-9[8:1]', ['1 tap star'], '-9[8:1]', '星星沒有寫終點'],
    ['1-4[2:1]q7-2[1:1]', ['1 tap star'], '-4[2:1]q7-2[1:1]', '有幾段星星沒有寫時長'],
    ['1-4q7[2:1]-2', ['1 tap star'], '-4q7[2:1]-2', '有幾段星星沒有寫時長'],
    ['1-4[8:1]*', ['1 tap star', '1 slide 0.5~0.75 1-4'], '*', '* 後面沒有星星'],
    ['1-4[8:1]*6[8:1]', ['1 tap star', '1 slide 0.5~0.75 1-4'], '6[8:1]', '看不出星星的形狀'],
    // 長到不可能，照算會吃光記憶體
    ['1h[#9999]', [], '1h[#9999]', '超過一小時，數字打錯了嗎？先略過'],
    ['1-4[9999##1]', ['1 tap star'], '-4[9999##1]', '超過一小時，數字打錯了嗎？先略過'],
    // 其他的音不受影響
    ['1/x/3', ['1 tap', '3 tap'], 'x', '看不出是哪個位置'],
    ['{0}1', ['1 tap'], '{0}', '看不懂這個分拍'],
    ['{8a}1', ['1 tap'], '{8a}', '看不懂這個分拍'],
    ['(#90)1', ['1 tap'], '(#90)', '看不懂這個 BPM'],
    ['<XY*2>1', ['1 tap'], '<XY*2>', '看不懂這個指令'],
  ])('%s', (cell, expected, text, reason) => {
    const source = `(120){4}${cell},2,E`;
    const { events, diagnostics } = read(source);
    expect(events.map(brief)).toEqual([...expected, '2 tap @0.5']);
    expect(diagnostics).toEqual([{ at: source.indexOf(text, 8), text, reason }]);
  });

  test('沒有寫 BPM，先當成 120', () => {
    const { events, diagnostics } = read('1,2,E');
    expect(events[1].time).toBe(0.5);
    expect(diagnostics).toEqual([{ at: 0, text: '1', reason: '前面沒有寫 BPM，先當成 120' }]);
  });

  test('一格長到超過一小時，後面就不讀', () => {
    const { events, diagnostics, end } = read('(120){4}1,(0.001)2,3,E');
    expect(events.map(({ position }) => position)).toEqual(['1', '2']);
    expect(diagnostics).toEqual([
      { at: 18, text: ',', reason: '超過一小時，數字打錯了嗎？從這裡開始沒有讀' },
    ]);
    expect(end).toBe(0.5);
  });
});

describe('maidata.txt', () => {
  const file = [
    '\uFEFF&title=測試曲',
    '&des=全部的作者',
    '&des_5=紫譜的作者',
    '&lv_4=12+',
    '&lv_5=14',
    '&inote_2=',
    '&inote_4=(120){4}1,2,E',
    '&inote_5=(60)',
    '{4}3,',
    'x,E',
  ].join('\r\n');

  test('切出每個難度，沒有音的不算', () => {
    const charts = parseCharts(file).map(({ title, difficulty, level, designer, events }) => {
      return [title, difficulty, level, designer, events.length];
    });
    expect(charts).toEqual([
      ['測試曲', 'EXPERT', '12+', '全部的作者', 2],
      ['測試曲', 'MASTER', '14', '紫譜的作者', 1],
    ]);
  });

  test('位置都從整份文字算', () => {
    const { events, diagnostics } = parseCharts(file)[1];
    expect(events[0].at).toBe(file.indexOf('3,\r\n'));
    expect(diagnostics[0].at).toBe(file.indexOf('x,E'));
  });

  test('&wholebpm 是沒有寫 BPM 時用的', () => {
    const { events, diagnostics } = read('&wholebpm=60\n&inote_5={4}1,2,E');
    expect(events[1].time).toBe(1);
    expect(diagnostics).toEqual([]);
  });

  test('不是譜面的文字', () => {
    expect(parseCharts('')).toEqual([]);
    expect(parseCharts('&title=只有曲名')).toEqual([]);
  });
});
