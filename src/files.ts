import { unzipSync } from 'fflate';

/** zip 開頭的 4 個位元組。.adx 是改了副檔名的 zip，所以看內容，不看副檔名 */
const ZIP = [0x50, 0x4b, 3, 4];
/** 壓縮檔裡的譜檔，可能在任何一層資料夾 */
const CHART_FILE = /(^|[/\\])maidata\.txt$/i;

/**
 * 檔案裡的每份譜面文字：壓縮檔就是裡面的每個 maidata.txt，其他就是整個檔案。
 * 圖片、音源這些不是文字的，回傳空的。
 */
export async function readSources(file: Blob): Promise<string[]> {
  const bytes = new Uint8Array(
    await file.arrayBuffer().catch(() => {
      throw new Error('讀不到。如果是資料夾，請選裡面的 maidata.txt，或先壓縮成 .zip');
    }),
  );
  if (isZip(bytes)) return unzip(bytes).map(toText);
  return bytes.includes(0) ? [] : [toText(bytes)];
}

export function isZip(bytes: Uint8Array): boolean {
  return ZIP.every((byte, i) => bytes[i] === byte);
}

function unzip(bytes: Uint8Array): Uint8Array[] {
  try {
    return Object.values(unzipSync(bytes, { filter: ({ name }) => CHART_FILE.test(name) }));
  } catch {
    throw new Error('壓縮檔打不開，可能壞了或有密碼');
  }
}

/** 換行一律用 \n，和輸入框裡的一樣，診斷的位置才對得上 */
function toText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes).replace(/\r\n?/g, '\n');
}
