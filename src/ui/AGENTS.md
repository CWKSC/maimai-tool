# src/ui

React 畫面，長相和行為照 `design.md`。

| 在哪裡 | 有什麼 |
|---|---|
| `paste/` `analysis/` `compare/` `library/` | 四個分頁 |
| `analysis/player/` | 播放：`clock.ts`、`stage.ts` 只算，`usePlayer.ts` 讓它動起來 |
| `notes/` `parts/` | 音和軌道怎麼畫；好幾頁共用的零件 |
| `book.ts` | 這次貼上的譜、打開哪一張、改過的手 |
| `words.ts` | 畫面上會組合的字 |
| `theme.css` | 顏色、字型、按鈕；其他樣式寫在元件旁邊的 `.module.css` |

- 分析的計算寫在 `src/core`，這裡只畫，因為官譜的數字是在 Node 用同一份程式算的。
- 要算一陣子的用 `ask()` 叫 Worker，不然畫面會卡住。
- 貼上的譜只在 `book.ts` 的 `reduce` 裡改，因為輸入框、清單、分析頁看的是同一份。
- 換分頁是用 `<Activity>` 藏起來，不要改成卸載，因為回來時要停在原本的地方。所以藏著的頁還在 DOM 裡；effect 在藏起來時清掉，出現時重跑。
- 播放的時間以 `AudioContext` 的時鐘為準，不要改用 `performance.now()` 累加，因為聲音和畫面會越差越多。
- 手機版面的 860 px 寫在 `hooks.ts` 和各個 `.css` 的 `@media`，要一起改，因為 `@media` 不能用 CSS 變數。
- 改了畫面，除了跑測試，還要用瀏覽器看桌面和手機寬度，因為測試看不出版面。
