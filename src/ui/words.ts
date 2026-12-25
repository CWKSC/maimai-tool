// 畫面上的字：名稱、時間、第幾小節、怎麼轉
import { BAR, beatAt } from '../core/tempo.ts';
import type {
  Dimension,
  Hand,
  NoteEvent,
  PatternRule,
  Section,
  TempoChange,
  Turn,
} from '../core/types.ts';

export const DIMENSION_NAMES: Record<Dimension, string> = {
  density: '密度',
  movement: '移動',
  jack: '連打',
  crossing: '交叉',
  slide: '星星',
  sweep: '掃鍵',
};

export const HAND_NAMES: Record<Hand, string> = { L: '左手', R: '右手' };

const KIND_NAMES: Record<NoteEvent['kind'], string> = {
  tap: '單點',
  hold: '長壓',
  slide: '星星',
  touch: '觸碰',
  touchhold: '觸碰長壓',
};

/** 例如「鍵 2 的單點」 */
export function nameNote({ position, kind, star }: NoteEvent): string {
  const where = /^[A-E]/.test(position) ? '感應區' : '鍵';
  return `${where} ${position} 的${star ? '星星頭' : KIND_NAMES[kind]}`;
}

/** 沒有曲名、沒有難度的也要有得叫 */
export function nameSong(title: string): string {
  return title || '沒有曲名';
}
export function nameLevel(difficulty: string, level: string): string {
  return [difficulty || '譜面', level].filter(Boolean).join(' ');
}

/** 第幾秒寫成 1:23 */
export function clock(time: number): string {
  const seconds = Math.max(0, Math.floor(time));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
export function clockRange({ start, end }: { start: number; end: number }): string {
  return `${clock(start)}–${clock(end)}`;
}

/** 物量和長度 */
export function describeSize(notes: number, sections: Section[]): string {
  return `${count(notes)} 音，${clock(sections.at(-1)!.end)}`;
}
export function count(notes: number): string {
  return notes.toLocaleString('en-US');
}

/** 第幾小節、小節裡的第幾拍，都從 1 算起 */
export function barAt(tempo: TempoChange[], time: number): { bar: number; beat: number } {
  const beat = wholeBeat(tempo, time);
  return { bar: Math.floor(beat / BAR) + 1, beat: (beat % BAR) + 1 };
}
export function describeBar(tempo: TempoChange[], time: number): string {
  const { bar, beat } = barAt(tempo, time);
  return `第 ${bar} 小節第 ${beat} 拍`;
}
/** 在第幾拍裡，從 0 算起。時間和拍子換來換去會差一點點，所以剛好在拍子上的要多加一些 */
export function wholeBeat(tempo: TempoChange[], time: number): number {
  return Math.max(0, Math.floor(beatAt(tempo, time) + 1e-4));
}

export function listPatterns(patterns: PatternRule[]): string {
  return patterns.join('、') || '沒有明顯的配置';
}

/** 每一段比前一段高或低多少。用畫面上看得到的整數算，讀者自己減才會對 */
export function listChanges(sections: Section[]): string[] {
  const scores = sections.map(({ score }) => Math.round(score));
  return scores.map((score, i) => {
    if (i === 0) return '';
    const change = score - scores[i - 1];
    return `${change > 0 ? '+' : change < 0 ? '−' : '±'}${Math.abs(change)}`;
  });
}

/** 要怎麼轉才會變成這樣 */
export function describeTurn({ rotate, mirror }: Turn): string {
  if (mirror) {
    if (rotate === 0) return '左右鏡像';
    if (rotate === 4) return '上下鏡像';
    return `鏡像再${describeTurn({ rotate, mirror: false })}`;
  }
  if (rotate === 0) return '方向相同';
  if (rotate === 4) return '轉半圈';
  return rotate < 4 ? `順轉 ${rotate} 格` : `逆轉 ${8 - rotate} 格`;
}
