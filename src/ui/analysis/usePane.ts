// 展開圖捲到哪裡
import { useLayoutEffect, useRef, useState } from 'react';

/** 第 0 秒上面留多高（px），第一個音和「第 1 段」才不會被切掉 */
export const HEAD = 24;
/** 離框的上緣幾成的地方算「現在」：圓盤畫這一拍，跳到某個時間也是放在這裡 */
const LINE = 0.3;

/** 捲了 scroll 時，「現在」在展開圖的多高。最開頭捲不上去，所以從第 0 秒慢慢移到 LINE */
export function lineAt(scroll: number, height: number): number {
  return Math.min(scroll * 2, scroll - HEAD + LINE * height);
}
/** 反過來：要讓「現在」在 y，得捲多少 */
export function scrollFor(y: number, height: number): number {
  return Math.max(y / 2, y + HEAD - LINE * height);
}

/** start 是一開始要看第幾秒，scale 是一秒多高 */
export function usePane(start: number, scale: number) {
  const [pane, setPane] = useState<HTMLElement | null>(null);
  /** top 是框的上緣在展開圖的多高，第 0 秒是 0 */
  const [view, setView] = useState({ top: 0, width: 0, height: 0 });
  /** 「現在」要是第幾秒。框藏起來再出現、或是縮放，都照這個捲 */
  const wanted = useRef(start);
  /** 上次是程式捲到哪裡 */
  const placed = useRef(0);

  /** 看使用者捲到哪裡 */
  const read = () => {
    if (!pane) return;
    const { scrollTop, clientWidth: width, clientHeight: height } = pane;
    const next = { top: scrollTop - HEAD, width, height };
    wanted.current = lineAt(scrollTop, height) / scale;
    setView(next);
    return next;
  };
  const moveTo = (time: number) => {
    wanted.current = time;
    if (!pane) return;
    pane.scrollTop = scrollFor(time * scale, pane.clientHeight);
    placed.current = pane.scrollTop;
    read();
  };
  /** 上次 moveTo 之後，使用者自己捲過了 */
  const isMoved = () => pane !== null && Math.abs(pane.scrollTop - placed.current) > 2;
  /** 要換成 next 了，讓 time 那一刻留在框裡原本的高度 */
  const keep = (time: number, next: number) => {
    const scroll = view.top + HEAD + time * (next - scale);
    wanted.current = lineAt(scroll, view.height) / next;
  };

  useLayoutEffect(() => {
    if (!pane) return;
    moveTo(wanted.current);
    const observer = new ResizeObserver(() => read());
    observer.observe(pane);
    return () => observer.disconnect();
  }, [pane, scale]);

  // 捲動的位置會被湊成整數，多加一點，才不會差一點點就算成前一拍
  const now = (lineAt(view.top + HEAD, view.height) + 1) / scale;
  return { ref: setPane, ...view, now, read, moveTo, isMoved, keep };
}
