// 核心算出來、畫面拿去用的資料格式。時間都是秒，從譜面開頭算

export type Hand = 'L' | 'R';

export type Dimension = 'density' | 'movement' | 'jack' | 'crossing' | 'slide' | 'sweep';

/** 怎麼轉動一段配置：先左右鏡像，再順時針轉 rotate 格（0–7） */
export interface Turn {
  rotate: number;
  mirror: boolean;
}

/** simai 的星星形狀 */
export type SlideShape = '-' | '>' | '<' | '^' | 'v' | 'p' | 'q' | 's' | 'z' | 'pp' | 'qq' | 'V' | 'w';

/** 星星軌道的一段。via 是大 V 的轉折點 */
export interface PathStep {
  shape: SlideShape;
  from: number;
  via?: number;
  to: number;
}

/** 一個音。星星算兩個：星星頭（tap）和軌道（slide），所以個數就是物量 */
export interface NoteEvent {
  time: number;
  beat: number;
  /** '1'–'8'、'A1'–'E8'、'C' */
  position: string;
  kind: 'tap' | 'hold' | 'slide' | 'touch' | 'touchhold';
  /** 外形是星星的單點 */
  star?: boolean;
  /** 星星開始滑的時間 */
  slideStart?: number;
  /** 長壓放開、星星滑完的時間 */
  end?: number;
  path?: PathStep[];
  break: boolean;
  ex: boolean;
  /** 在整份文字裡的位置：指到位置的字，星星軌道指到形狀的符號 */
  at: number;
}

/** 看不懂、略過的寫法。text 是原文，從整份文字的 at 開始 */
export interface Diagnostic {
  at: number;
  text: string;
  reason: string;
}

export interface TempoChange {
  time: number;
  beat: number;
  bpm: number;
}

/** 解析一張譜的結果 */
export interface Chart {
  /** 這四個是檔案裡寫的，原樣顯示；沒寫就是空字串 */
  title: string;
  difficulty: string;
  level: string;
  designer: string;
  /** BPM 在哪裡變 */
  tempo: TempoChange[];
  /** 照時間排 */
  events: NoteEvent[];
  diagnostics: Diagnostic[];
  end: number;
}

export interface HandHint {
  /** 第幾個 event */
  event: number;
  hand: Hand;
  /** 這個音換手會多花多少成本，接近 0 代表兩手都可以。使用者指定的是 Infinity */
  margin: number;
  crossing: boolean;
  impossible: boolean;
  /** 滑星星時順便按到的觸碰才有：跟著哪顆星星（第幾個 event） */
  ride?: number;
}

/** 0–100 的分數 */
export interface Score {
  total: number;
  peak: number;
  parts: Record<Dimension, number>;
}

export interface Section {
  start: number;
  end: number;
  score: number;
  /** 比前一段高或低多少 */
  change: number;
  patterns: PatternRule[];
  /** 最難那一小節的開始時間 */
  hardest: number;
  /** 和前面哪一段相同；share 是相同的音占多少，0–1 */
  sameAs?: Turn & { section: number; share: number };
}

/** 有名字的配置，規則在 plan.md 的「配置」 */
export const PATTERN_RULES = [
  '縱連',
  '交互',
  '掃鍵',
  '轉圈',
  '散打',
  '大位移',
  '反手',
  '錯位',
  '一筆畫',
  '海底譚',
] as const;
export type PatternRule = (typeof PATTERN_RULES)[number];

export interface PatternHit {
  rule: PatternRule;
  start: number;
  end: number;
  events: number[];
}

/** 重複出現的配置，size 是幾組音 */
export interface Motif {
  size: number;
  places: (Turn & { start: number; end: number })[];
}

/** 幾張譜的共通配置，chart 是第幾張 */
export interface CommonMotif {
  size: number;
  places: (Turn & { chart: number; start: number; end: number })[];
}

/** 每 hop 秒一點，0–100 */
export interface Timeline {
  hop: number;
  total: number[];
  parts: Record<Dimension, number[]>;
}

/** 使用者貼上或匯入的譜：完整結果，只留在瀏覽器 */
export interface AnalysisResult extends Chart {
  hands: HandHint[];
  patterns: PatternHit[];
  motifs: Motif[];
  timeline: Timeline;
  sections: Section[];
  score: Score;
}

/** 官譜的分析數字：public/library/ 只能有這些欄位 */
export interface LibraryEntry {
  id: string;
  title: string;
  type: 'dx' | 'std';
  difficulty: string;
  level: string;
  notes: number;
  score: Score;
  timeline: { hop: number; total: number[] };
  sections: Section[];
  patternCounts: Partial<Record<PatternRule, number>>;
  /** 演算法和參考值的指紋，算出來的數字有變就會不同 */
  version: string;
}
