import { analyzeCharts } from './core/analyze.ts';
import { assignHands } from './core/hands/assign.ts';
import { findCommonMotifs } from './core/patterns/motifs.ts';
import { readSources } from './files.ts';

/** 在 Worker 裡做的事，畫面用 analyzer.ts 的 ask() 叫 */
const jobs = { readSources, analyzeCharts, assignHands, findCommonMotifs };

export type Jobs = typeof jobs;

export interface Request {
  id: number;
  job: keyof Jobs;
  args: unknown[];
}

export interface Reply {
  id: number;
  result?: unknown;
  /** 做不到的原因 */
  error?: string;
}

addEventListener('message', async ({ data: { id, job, args } }: MessageEvent<Request>) => {
  const run = jobs[job] as (...args: unknown[]) => unknown;
  let reply: Reply;
  try {
    reply = { id, result: await run(...args) };
  } catch (error) {
    reply = { id, error: error instanceof Error ? error.message : String(error) };
  }
  postMessage(reply);
});
