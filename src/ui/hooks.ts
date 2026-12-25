import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

/** 和各個 .css 裡的 @media 一樣 */
const NARROW = '(width < 860px)';

/** 是不是手機的版面 */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(NARROW);
      query.addEventListener('change', notify);
      return () => query.removeEventListener('change', notify);
    },
    () => matchMedia(NARROW).matches,
    () => false,
  );
}

/** 永遠是同一個函式，叫了會做最新的事。交給 memo 的元件，才不會每次都重畫 */
export function useStable<Args extends unknown[]>(latest: (...args: Args) => void) {
  const current = useRef(latest);
  useLayoutEffect(() => {
    current.current = latest;
  });
  return useCallback((...args: Args) => current.current(...args), []);
}
