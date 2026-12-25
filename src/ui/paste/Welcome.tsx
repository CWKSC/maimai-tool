import { useEffect, useMemo, useState } from 'react';
import { ask } from '../../analyzer.ts';
import { actionsOf } from '../../core/hands/actions.ts';
import type { AnalysisResult } from '../../core/types.ts';
import { fetchSample, SAMPLES } from '../../samples.ts';
import { Notes, Tracks } from '../notes/Notes.tsx';
import css from './Welcome.module.css';

/** 範例譜的這一小段：星星、觸碰、兩手換來換去都有，又不會太擠 */
const PIECE = { sample: SAMPLES[0], from: 29.92, seconds: 2.5 };
const LANE = 60;
const SCALE = 156;
const HEIGHT = PIECE.seconds * SCALE;

/** 第一次來 */
export function Welcome({ onSamples }: { onSamples: () => void }) {
  return (
    <section className={css.welcome}>
      <Picture />
      <dl>
        <dt>拆譜</dt>
        <dd>分成幾段、每段在考什麼、最難在哪一小節</dd>
        <dt>分析</dt>
        <dd>六個面向的難度，隨時間怎麼變</dd>
        <dt>指法</dt>
        <dd>每個音建議用哪隻手、有多確定、哪裡交叉</dd>
      </dl>
      <button type="button" className="filled" onClick={onSamples}>
        用範例譜看看
      </button>
      <p>範例是 chika3742 的自製譜（MIT 授權）</p>
    </section>
  );
}

/** 展開圖的例子 */
function Picture() {
  const [chart, setChart] = useState<AnalysisResult>();
  useEffect(() => {
    let isGone = false;
    const load = async () => {
      const [text] = await ask('readSources', await fetchSample(PIECE.sample));
      const [first] = await ask('analyzeCharts', text);
      if (!isGone) setChart(first);
    };
    // 拿不到就只有底色，不影響貼譜
    load().catch(() => {});
    return () => {
      isGone = true;
    };
  }, []);
  const actions = useMemo(() => chart && actionsOf(chart.events, chart.hands), [chart]);

  const top = PIECE.from * SCALE;
  const half = LANE * 4;
  const piece = {
    from: PIECE.from,
    to: PIECE.from + PIECE.seconds,
    lane: LANE,
    scale: SCALE,
  };
  return (
    <svg
      viewBox={`0 ${top} ${half * 2} ${HEIGHT}`}
      role="img"
      aria-label="展開圖的例子：藍色是左手、橘色是右手，線是手移動的路線"
    >
      <rect className={css.ground} data-hand="L" y={top} width={half} height={HEIGHT} />
      <rect className={css.ground} data-hand="R" x={half} y={top} width={half} height={HEIGHT} />
      <path className={css.middle} d={`M${half} ${top}v${HEIGHT}`} />
      {chart && actions && (
        <>
          <Tracks events={chart.events} hands={chart.hands} {...piece} />
          <Notes events={chart.events} hands={chart.hands} actions={actions} {...piece} />
        </>
      )}
    </svg>
  );
}
