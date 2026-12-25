import type { Jobs, Reply, Request } from './worker.ts';

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
/** 還在等的事 */
const waiting = new Map<number, (reply: Omit<Reply, 'id'>) => void>();
let count = 0;
let broken = '';

worker.addEventListener('message', ({ data: { id, ...reply } }: MessageEvent<Reply>) => {
  waiting.get(id)?.(reply);
  waiting.delete(id);
});
worker.addEventListener('error', () => {
  broken = '計算的程式沒有載入，請重新整理';
  for (const answer of waiting.values()) answer({ error: broken });
  waiting.clear();
});

/** 叫 Worker 做一件事，做不到就 reject。除了讀檔案，先叫的先回來 */
export function ask<J extends keyof Jobs>(
  job: J,
  ...args: Parameters<Jobs[J]>
): Promise<Awaited<ReturnType<Jobs[J]>>> {
  return new Promise((resolve, reject) => {
    if (broken) throw new Error(broken);
    const request: Request = { id: count++, job, args };
    worker.postMessage(request);
    waiting.set(request.id, ({ result, error }) => {
      if (error === undefined) resolve(result as Awaited<ReturnType<Jobs[J]>>);
      else reject(new Error(error));
    });
  });
}
