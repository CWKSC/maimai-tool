/** maidata.txt 的一個欄位。at 是值在整份文字裡從哪裡開始 */
export interface Field {
  at: number;
  text: string;
}

/** 切出 `&名字=值`。值可以有好幾行，到下一個行首的 & 為止 */
export function splitFields(source: string): Map<string, Field> {
  const heads = [...source.matchAll(/^\uFEFF?&([^=\r\n]+)=/gm)];
  return new Map(
    heads.map((head, i) => {
      const at = head.index + head[0].length;
      const stop = heads[i + 1]?.index ?? source.length;
      return [head[1].trim(), { at, text: source.slice(at, stop) }];
    }),
  );
}
