/** 範例譜，在 public/samples/ */
export const SAMPLES = ['marbleblue', 'as-the-shine-of-sirius', 'human-mania', 'the-peachy-key'];

/** 下載範例譜，之後和匯入的檔案一樣處理 */
export function fetchSamples(): Promise<Blob[]> {
  return Promise.all(SAMPLES.map(fetchSample));
}

export async function fetchSample(name: string): Promise<Blob> {
  const response = await fetch(`${import.meta.env.BASE_URL}samples/${name}/maidata.txt`);
  if (!response.ok) throw new Error('範例譜下載不到');
  return response.blob();
}
