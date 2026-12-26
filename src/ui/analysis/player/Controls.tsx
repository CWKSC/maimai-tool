import { memo } from 'react';
import css from './Controls.module.css';
import { FASTEST, type Options, RATES } from './options.ts';

interface Props {
  isPlaying: boolean;
  options: Options;
  onToggle: () => void;
  onOptions: (options: Options) => void;
}

/** 播放列 */
export const Controls = memo(function Controls({ isPlaying, options, onToggle, onOptions }: Props) {
  const { rate, isLooping, hasSound, flight } = options;
  const change = (next: Partial<Options>) => onOptions({ ...options, ...next });
  return (
    <section className={css.controls} aria-label="播放">
      <button type="button" className={css.play} onClick={onToggle}>
        <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden="true">
          <path d={isPlaying ? 'M2 1h3.5v12H2zM8.5 1H12v12H8.5z' : 'M2 1l11 6-11 6z'} />
        </svg>
        {isPlaying ? '暫停' : '播放'}
      </button>
      <div className={css.rates} role="group" aria-label="速度">
        {RATES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === rate}
            onClick={() => change({ rate: value })}
          >
            {value}×
          </button>
        ))}
      </div>
      <button
        type="button"
        className={css.toggle}
        aria-pressed={isLooping}
        onClick={() => change({ isLooping: !isLooping })}
      >
        循環這一段
      </button>
      <button
        type="button"
        className={css.toggle}
        aria-pressed={hasSound}
        onClick={() => change({ hasSound: !hasSound })}
      >
        打擊音
      </button>
      <div className={css.flight} role="group" aria-label="音的飛行速度">
        <span>飛行速度</span>
        <button
          type="button"
          className="outlined"
          aria-label="飛慢一點"
          disabled={flight === 1}
          onClick={() => change({ flight: flight - 1 })}
        >
          −
        </button>
        <b aria-live="polite">{flight}</b>
        <button
          type="button"
          className="outlined"
          aria-label="飛快一點"
          disabled={flight === FASTEST}
          onClick={() => change({ flight: flight + 1 })}
        >
          +
        </button>
      </div>
    </section>
  );
});
