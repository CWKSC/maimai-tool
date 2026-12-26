// 播放用的時鐘和打擊音。聲音是當場合成的，不用音檔

/** 一聲多長（秒）、多大聲 */
const LENGTH = 0.05;
const VOLUME = 0.45;

export interface Sound {
  /** 現在排的聲音，最早能從第幾秒開始響 */
  now: () => number;
  /** 現在耳朵聽到的是第幾秒。比 now 晚，因為聲音送到喇叭要時間 */
  heard: () => number;
  /** 在第 at 秒響一聲 */
  tick: (at: number) => void;
  /** 還沒響的都不響了 */
  cancel: () => void;
  mute: (isMuted: boolean) => void;
  wake: () => void;
  rest: () => void;
}

let shared: Sound | undefined;

/** 整個網站共用一個。使用者按了播放才能叫，不然瀏覽器不准出聲 */
export function openSound(): Sound {
  return (shared ??= createSound());
}

function createSound(): Sound {
  const context = new AudioContext({ latencyHint: 'interactive' });
  const volume = context.createGain();
  volume.connect(context.destination);
  const click = createClick(context);
  const waiting = new Set<AudioBufferSourceNode>();
  // 快速按播放、暫停時，前一次還沒做完就會被取消，不是錯誤
  const ignore = () => {};
  return {
    now: () => context.currentTime,
    heard: () => {
      // currentTime 一次跳一小段，照它畫會抖；這個可以推算到現在這一刻
      const { contextTime = 0, performanceTime = 0 } = context.getOutputTimestamp();
      if (!performanceTime) return context.currentTime;
      const time = contextTime + (performance.now() - performanceTime) / 1000;
      return Math.min(context.currentTime, time);
    },
    tick: (at) => {
      const source = new AudioBufferSourceNode(context, { buffer: click });
      source.connect(volume);
      source.onended = () => waiting.delete(source);
      waiting.add(source);
      source.start(Math.max(at, context.currentTime));
    },
    cancel: () => {
      for (const source of waiting) source.stop();
      waiting.clear();
    },
    mute: (isMuted) => {
      volume.gain.value = isMuted ? 0 : VOLUME;
    },
    wake: () => void context.resume().catch(ignore),
    rest: () => void context.suspend().catch(ignore),
  };
}

/** 很快變小聲的高音，加上開頭一點點雜音 */
function createClick(context: AudioContext): AudioBuffer {
  const { sampleRate } = context;
  const buffer = context.createBuffer(1, Math.ceil(LENGTH * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    const tone = Math.sin(2 * Math.PI * 1500 * time) * Math.exp(-time * 110);
    const noise = (Math.random() * 2 - 1) * Math.exp(-time * 500);
    samples[i] = tone * 0.7 + noise * 0.3;
  }
  return buffer;
}
