import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toSteps } from '../../../core/steps.ts';
import type { AnalysisResult } from '../../../core/types.ts';
import { useStable } from '../../hooks.ts';
import { loopAt, playedTo, type Run, TAIL, ticksBetween } from './clock.ts';
import type { Options } from './options.ts';
import { openSound, type Sound } from './sound.ts';

/** 打擊音提早多久排好（秒），畫面卡一下也不會漏 */
const AHEAD = 0.1;
/** 按了之後多久才開始走（秒），第一聲才來得及 */
const DELAY = 0.05;
/** 從要的時間再往前一點點開始，剛好在那一刻的音才不會漏掉 */
const EARLY = 0.02;

interface Props {
  chart: AnalysisResult;
  options: Options;
  /** 每一格都會叫，播到第 time 秒 */
  onTime: (time: number) => void;
  /** 停下來了，停在第 time 秒 */
  onStop: (time: number) => void;
}

/** 播放一張譜。time 是播到第幾秒，沒在播就是 undefined */
export function usePlayer({ chart, options, onTime, onStop }: Props) {
  const { events, sections } = chart;
  const { rate, isLooping, hasSound } = options;
  const end = sections.at(-1)!.end;
  const [time, setTime] = useState<number>();
  const isPlaying = time !== undefined;
  /** 同時的音只響一聲 */
  const times = useMemo(() => {
    return toSteps(events, ({ kind }) => kind !== 'slide').map((step) => step.time);
  }, [events]);
  const playing = useRef<{ sound: Sound; run: Run; ticked: number; time: number }>(undefined);

  const begin = (sound: Sound, from: number, early: number) => {
    sound.cancel();
    const clock = sound.now() + DELAY;
    const loop = isLooping ? loopAt(sections, from) : undefined;
    const run = { clock, time: from - early, rate, loop };
    playing.current = { sound, run, ticked: clock, time: from };
  };

  /** 從第 from 秒開始播。正在播的話就是跳過去 */
  const play = useStable((from: number) => {
    const sound = openSound();
    sound.mute(!hasSound);
    sound.wake();
    begin(sound, from, EARLY);
    setTime(from);
  });

  const stop = useStable((at?: number) => {
    if (!playing.current) return;
    const { sound, time: last } = playing.current;
    playing.current = undefined;
    sound.cancel();
    sound.rest();
    setTime(undefined);
    onStop(at ?? last);
  });

  const draw = useStable(() => {
    const now = playing.current;
    if (!now) return;
    const { sound, run } = now;
    const next = playedTo(run, sound.heard());
    if (!run.loop && next >= end + TAIL) return stop(end);
    now.time = Math.max(0, next);
    const until = Math.max(now.ticked, sound.now() + AHEAD);
    for (const at of ticksBetween(times, run, now.ticked, until)) sound.tick(at);
    now.ticked = until;
    // 要和展開圖捲動的位置在同一格畫出來
    flushSync(() => {
      setTime(now.time);
      onTime(now.time);
    });
  });

  useEffect(() => {
    if (!isPlaying) return;
    let frame = requestAnimationFrame(function loop() {
      frame = requestAnimationFrame(loop);
      draw();
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  // 播放中改速度、改循環，從現在的地方接著播
  useEffect(() => {
    if (playing.current) begin(playing.current.sound, playing.current.time, 0);
  }, [rate, isLooping]);
  useEffect(() => playing.current?.sound.mute(!hasSound), [hasSound]);

  // 換了譜、換分頁、瀏覽器切到背景，都停下來
  useEffect(() => {
    const check = () => document.hidden && stop();
    document.addEventListener('visibilitychange', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      stop();
    };
  }, [chart]);

  return { time, isPlaying, play, stop };
}
