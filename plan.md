# 計畫：maimai 譜面分析網站

放在 GitHub Pages 的靜態網站。使用者貼上或匯入譜面（simai 格式），瀏覽器算出三件事：

| 功能 | 回答什麼 |
|---|---|
| 拆譜 | 分成哪幾段、每段在考什麼、哪幾段其實是同一段轉了方向或左右鏡像、該怎麼打 |
| 分析 | 有哪些配置、出現在哪；整張和各面向的難度分數；難度隨時間怎麼變；幾張譜之間的共通配置 |
| 指法 | 每個音建議用哪隻手、有多確定、哪裡得交叉 |

另外可以直接查已經分析過的官譜，但只有數字（總分、每段負荷、配置次數）。要看每個音怎麼打，就自己貼譜。

- 「拆譜」照玩家的用法：把譜分段研究，找出每段適合的打法（[巴哈姆特的用語整理](https://forum.gamer.com.tw/Co.php?bsn=37505&sn=6924)）。
- maimai 用整隻手打，所以「指法」指左右手分配，不細到哪根手指。
- 畫面怎麼設計在 `design.md`，這份只寫畫面以外的。

## 已經決定的（使用者要的，2026-12-24）

- 譜面由使用者貼上或匯入，不離開瀏覽器。
- repo 和網站不放官方譜面本身，只放官譜的分析數字。
- 程式用 MIT 授權。
- 難度先給 0–100 的相對分數，不推估官方定數。

## 可行性

### 譜面從哪來

| 來源 | 授權與限制 | 怎麼用 |
|---|---|---|
| 使用者貼上或匯入 | 由使用者負責 | **主要來源** |
| [simai wiki](https://w.atwiki.jp/simai/)：玩家抄寫的官譜文字，2013 年就有，現在還每天更新 | 譜面列表頁寫明可以貼進 `maidata.txt` 使用；但 [atwiki 條款](https://atwiki.jp/tos)第 11 條不准未經同意複製、轉發 | **使用者自己複製貼上**；我們不抓、不轉放 |
| [chika3742/majdata-charts](https://github.com/chika3742/majdata-charts)：90 個自製譜檔，不含音源，共 0.4 MB | MIT，要附授權聲明 | **網站範例和測試資料** |
| [Majdata.net](https://docs.majdata.net/majdatanet/api)：約 2.2 萬張自製譜 | 沒找到授權條款；瀏覽器的跨站限制擋住譜面檔 | 不接，使用者可以自己下載再匯入 |
| [DXRating](https://dxrating.net)：1,821 首歌的等級、定數、物量 | 可自由使用，要標出處 | 第一版不用，以後想補官方定數再接 |
| 從機台轉出來的官譜（GitHub 上的轉檔 repo、查分網站的譜面檔） | 沒有授權 | 不用、不連 |

### mai-notes 怎麼做，我們差在哪

[mai-notes](https://mai-notes.com/) 是個人營運的非官方免費網站。它載入時讀 simai wiki 上登錄的譜，提供動畫、變速、密度圖和人工標籤，不放音源。它的[條款](https://mai-notes.com/terms)沒提到 SEGA 的許可，所以它的存在只說明目前沒人管，不代表允許。

我們做它沒有的：左右手、自動分段、難度曲線、自動找配置。它的條款禁止解析網站，所以不要拆它的程式碼或 API。

### 授權風險（查資料的整理，不是法律意見）

- **非營利有幫助，但不夠。** [美國著作權局](https://www.copyright.gov/fair-use/)說不是所有非營利使用都算合理，還要看用了多少、有沒有轉化成新用途、對市場的影響。只放分析數字較站得住，整張譜照放就弱很多。
- **合理使用是事後才能主張的。** GitHub 收到 [DMCA 通知](https://docs.github.com/en/site-policy/content-removal-policies/dmca-takedown-policy)後，約 1 個工作天內沒處理就會停用整個 repo，重複侵權會停帳號。[反通知](https://docs.github.com/en/site-policy/content-removal-policies/guide-to-submitting-a-dmca-counter-notice)要交出真實姓名、地址、電話，並接受美國法院管轄。
- **日本法**：[著作權法](https://laws.e-gov.go.jp/law/345AC0000000048)第 30 條之 4 容許為了分析而使用，但不包括讓人直接欣賞作品本身。第 113 條規範引導到侵權內容的網站，所以只連 wiki 首頁，不逐首連到譜面。
- **SEGA** 的[遊玩規約](https://info-maimai.sega.jp/1655/)禁止解析、改造和逆向工程；[2020 年公告](https://maimai.sega.jp/news/2020-08-24/)說公開解析出來的未發布資訊可能被停權。
- **譜面本身有沒有著作權**，沒找到判決。用檔名搜尋 GitHub 公開的通知，也沒找到 maimai 譜面的案例，但不代表沒有風險。
- 權利人要求移除時，先移除再討論。

### GitHub Pages

只能放靜態檔，網站上限 1 GB、每月流量約 100 GB（[官方說明](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)）。所以沒有後端、沒有金鑰，全部在瀏覽器算。

### 原型試出來的結果

除了最後一列，都用上面的 MIT 譜試算。原型用完即丟、不在 repo，需要的數字都寫在這份。

| 項目 | 結果 |
|---|---|
| 解析 | 101 張共 38 毫秒，沒有一張整張放棄；6 張有診斷訊息，都是譜裡的筆誤 |
| 左右手 | 每張約 30 毫秒，含信心；0.11% 的動作排不出可行打法，91 張裡 51 張完全沒有 |
| 重複配置 | 每張約 20 毫秒；中位數有 43% 的譜面屬於重複出現的配置 |
| 轉向與鏡像 | 小節完全相同的占 1.1%，轉向或鏡像後才相同的另有 6.0%，所以一定要處理 |
| 共通配置 | 沒告訴程式任何配置名稱，最常見的 8 音配置就是掃鍵（91 張裡 55 張有） |
| 難度分數 | 和作者自標等級的排名相關 0.73（95% 區間 0.61–0.86）；只算密度是 0.59 |
| 從 wiki 貼上 | 《ウミユリ海底譚》4 個難度都沒有診斷訊息，事件數和 DXRating 的物量完全相同；分數從 BASIC 到 MASTER 是 3、9、14、30，海底譚規則只在 MASTER 命中（6 次） |

**難度分數的證據還很弱**：只有 89 張、同一位作者、等級是自己標的，只夠確認方向沒錯。

## 架構

TypeScript + Vite + Vitest，用 GitHub Actions 部署（`base: '/maimai-tool/'`）。執行時只依賴 React（MIT，畫面用，使用者要的）和 `fflate`（MIT，解壓縮用）。

```
src/core/          純邏輯：不碰畫面、不連網，同樣輸入一定得到同樣輸出
  simai/           切欄位、解析成事件、診斷
  geometry.ts      座標、旋轉、鏡像
  hands/           左右手
  patterns/        具名配置、重複配置、跨譜共通配置
  load/            負荷曲線、分段、分數、reference.json
  analyze.ts       analyzeChart()：把上面串起來
src/worker.ts      在 Web Worker 裡算，匯入很多張也不卡
src/ui/            React 畫面，照 design.md
public/library/    官譜的分析數字
public/samples/    幾張範例譜和授權聲明
charts-local/      你自己貼的官譜文字，不進 git
tests/corpus/      上面那 90 個 MIT 譜檔和授權聲明
tests/phrases/     短句和預期結果
scripts/           產生官譜數字、公開內容檢查、差異測試、產生 reference.json、量時間
```

**可以重用（MIT）**：[simai.js](https://github.com/reflektone-games/simai.js) 當解析的對照組、[simai-radar](https://github.com/SniperPigeon/simai-radar) 的 `docs/ANALYSIS.md` 有各面向的公式、[maimai-chart-browser](https://github.com/arussin/maimai-chart-browser) 有配置規則和版本管理的做法。

**不能搬程式碼**：MajdataPlay、MajdataView、MaiPlay（GPL）、MaiMotionDemo（AGPL），以及沒標授權的 MaiMuriDX、MaiDiffPredictor。

### 輸出格式

```ts
type Hand = 'L' | 'R';
type Dimension = 'density' | 'movement' | 'jack' | 'crossing' | 'slide' | 'sweep';

interface NoteEvent {
  time: number; beat: number;            // 秒、拍
  position: string;                      // '1'–'8'、'A1'–'E8'、'C'
  kind: 'tap' | 'hold' | 'slide' | 'touch' | 'touchhold';
  star?: boolean;                        // 星星頭（kind 是 tap）；軌道是另一個 slide 事件
  slideStart?: number; end?: number;     // 星星開始滑的時間、長壓或星星結束的時間
  path?: { shape: string; from: number; via?: number; to: number }[];
  break: boolean; ex: boolean;
  at: number;                            // 在整份文字裡的位置
}

interface Score { total: number; peak: number; parts: Record<Dimension, number> }

interface Section {
  start: number; end: number; score: number;
  change: number;                                            // 比前一段高或低多少
  patterns: string[]; hardest: number;                       // hardest：最難那一小節的開始時間
  sameAs?: { section: number; rotate: number; mirror: boolean; share: number };  // share：相同的音占多少，0–1
}

// 使用者貼上或匯入的譜：完整結果，只留在瀏覽器
interface AnalysisResult {
  title: string; difficulty: string; level: string; designer: string;  // 檔案裡寫的，原樣顯示
  tempo: { time: number; beat: number; bpm: number }[];      // BPM 在哪裡變，畫小節線用
  events: NoteEvent[];
  diagnostics: { at: number; text: string; reason: string }[];
  hands: { event: number; hand: Hand; margin: number; crossing: boolean; impossible: boolean;
           ride?: number }[];                                // 順便按到的觸碰才有：跟著哪顆星星（event）
  patterns: { rule: string; start: number; end: number; events: number[] }[];
  motifs: { size: number; places: { start: number; end: number; rotate: number; mirror: boolean }[] }[];
  timeline: { hop: number; total: number[]; parts: Record<Dimension, number[]> };
  sections: Section[];
  score: Score;
}

// 幾張譜的共通配置，chart 是第幾張
interface CommonMotif {
  size: number;
  places: { chart: number; start: number; end: number; rotate: number; mirror: boolean }[];
}

// 官譜：public/library/ 只能有這些欄位
interface LibraryEntry {
  id: string; title: string; type: 'dx' | 'std'; difficulty: string; level: string;
  notes: number;
  score: Score;
  timeline: { hop: number; total: number[] };
  sections: Section[];
  patternCounts: Record<string, number>;
  version: string;                                           // 演算法和參考值的版本
}
```

`margin` 是「這個音換手會多花多少成本」，接近 0 代表兩手都可以。

畫面會用到 `src/core/` 的三個函式：整份文字 → `AnalysisResult[]`（一份檔案可以有好幾個難度）；`events` 加上使用者指定的手 → 新的 `hands`；幾張 `AnalysisResult` → `CommonMotif[]`。

## 演算法

### 1. 解析

照[官方規格](https://w.atwiki.jp/simai/pages/1003.html)自己寫。不直接用 simai.js，因為它有 6 種星星時長寫法算錯（`[240#4:1]` 應該是 0.25 秒，它算成 0.004 秒），遇到變速指令 `<HS*>` 會放棄整張，也不提供原文位置。

- 看不懂的寫法記成診斷，只跳過那個音，其餘照算。
- 變速指令只影響顯示，不影響時間，略過並記下來。
- 要接受只有譜面本文、沒有 `&title` 等欄位的文字，因為從 wiki 複製下來就是這樣。

### 2. 左右手

動態規劃：狀態是兩隻手各自的最後一個動作，同時的音算一組，逐組往前推，每步保留最好的 64 個狀態。抽 11 張和保留 3,000 個比，成本一樣。

三條關鍵規則，讓做不到的動作從 3.41% 降到 0.11%：

- **先比做不到的動作有幾個，再比成本。** 全部加在一起比的話，程式會叫一隻手同時按兩個遠鍵。
- **星星可以晚 0.1 秒內起手。** 否則星星起手撞上雙押就會被判成做不到。
- **滑星星時順便按到的觸碰，跟著那顆星星的手，不另外算動作。** 離軌道 0.3 以內、時間在開始滑前 0.03 秒到滑完後 0.05 秒之間就算。

成本的起始值（座標以按鍵圈為半徑 1，A 和 D 0.85、E 0.62、B 0.42、C 0）：

| 成本 | 起始值 |
|---|---|
| 移動，v 是距離除以空檔 | 0.55 ×（v/9）²，最多 0.55；超過 9 再加 2.2 ×（v/9 − 1） |
| 同一手 0.2 秒內重擊，dt 是間隔 | 0.9 ×（0.2/dt − 1）^1.5 |
| 站錯邊、兩手交叉 | 0.35、1.1，各乘以越過的距離 |
| 雙押給同一手（只限相鄰鍵） | 2.5 |
| 0.25 秒內連續按相鄰的鍵或觸碰（距離 0.8 以內） | 當成一手掃過，不算重擊 |

- 時間假設：相差 4 毫秒內算同時；單點占住手 0.03 秒，星星占到滑完 85%；另一手 0.35 秒內還在用才算交叉，越過 0.3 以上才標出來。
- 信心：把每個音強制換手、其餘重排，比較成本差。不用真的逐音重排，往前、往後各算一次就有全部的答案；抽查 438 個音，和逐音重排的結果完全相同。
- 使用者可以指定某個音的手，其餘重算。改一個音，中位數有 2 個音跟著換手，九成的改動只影響前後 0.81 秒。
- 已知不足：扇形星星（`w`）沒有當成兩手一起滑；掃鍵的頭尾音偶爾分到另一手；速度上限 9 還沒校準，有約 6% 的移動超過它的 1.5 倍。

### 3. 配置

**具名配置**要同時符合形狀、夠密、有持續，三個條件缺一不可。只看形狀會到處誤報：原型的「星星等待中夾音」在 91 張裡報了 4,000 次。密度用局部壓力 P = 音數 ÷ max(0.25, 拍數) × BPM ÷ 120。門檻的起始值參考 [Milk Blog 的 5,364 張分析](https://blog.wmc.pub/posts/maimai-chart-analysis/)，海底譚參考 [evnchn 的規則](https://github.com/evnchn-agentic/maimai)：

| 配置 | 形狀 | 密度 |
|---|---|---|
| 縱連 | 同一鍵 3 次以上 | 間隔 0.5 拍以內 |
| 交互 | 兩鍵輪流 4 音以上 | 間隔 0.5 拍以內，P ≥ 4.5（試作時訂的） |
| 掃鍵 | 相鄰鍵同方向 4 音以上 | 間隔 0.5 拍以內，P ≥ 5（試作時訂的） |
| 轉圈 | 掃鍵 8 步以上，而且經過全部 8 鍵 | 同掃鍵 |
| 散打 | 短時間內 4 個不同位置，不屬於掃鍵或交互 | P ≥ 5.5 |
| 大位移 | 跨 3 鍵以上，至少 3 個落點 | P ≥ 5.5 |
| 反手 | 正對面兩鍵同押 | P ≥ 4.5 |
| 錯位 | 星星等待期間插入 2 個以上時間點的按鍵 | 連續幾小節就合併 |
| 一筆畫 | 4 顆以上星星首尾相接 | 不限 |
| 海底譚 | 星星開始滑的那一刻，有音打在它的起手位置（誤差在等待時間的 1/4 以內），連續 5 次以上 | 間隔 1 拍以內（試作時訂的） |

同一種配置相隔 1 拍以內就併成一次。海底譚不要放寬到連續 3 次，那樣 91 張裡有 81 張會命中（現在是 43 張，還沒有人核對過）；也不要縮到 0.5 拍，那樣連《ウミユリ海底譚》原曲都抓不到。

**重複配置**不用事先命名：

- 把一串音的 8 種旋轉 × 2 種鏡像都寫出來，取最小的當代表；代表相同就是同一種配置。
- `<` 和 `>` 要先換成順時針、逆時針，因為它們的方向會隨起點在上半或下半而變。
- 用滾動雜湊找 4–64 組音的重複，從長的開始選，選過的不再重複算。
- 匯入多張時，同一個代表出現在幾張譜裡，就是它們的共通配置。

### 4. 難度分數和時間軸

每個動作在六個面向各有貢獻。各面向先除以參考譜的中位數，再等權平均，就是這個動作的負荷。

| 面向 | 每個動作貢獻多少 |
|---|---|
| 密度 | 1 |
| 移動 | 上面的移動成本，最多 2 |
| 連打 | 同一手 0.22 秒內重擊：0.2/dt − 1（不低於 0）再加 0.12，最多 2 |
| 交叉 | 上面的站錯邊加兩手交叉 |
| 星星 | 星星本身 1；別的音落在星星等待或滑動期間也算 1 |
| 掃鍵 | 相鄰鍵同方向 3 音以上、間隔 0.25 秒以內，每音 1 |

- **時間軸**：負荷用前後 2 秒平滑，每 0.5 秒一點。
- **整張分數是時間軸的平均，段落分數是那一段的平均**，所以一定對得上。尖峰（第 90 百分位）另外列。
- **換成 0–100**：100 ×（1 − 2^(−x/m)），x 是負荷，m 是參考譜的中位數。0 是沒有負荷，50 是參考譜的中間，負荷兩倍是 75。
- **參考值**由腳本從 MIT 譜產生，存成 `reference.json`；換參考譜就升版號，因為分數會跟著變。

原型算出的中位分數隨自標等級遞增：11 是 14 分、12+ 是 34、13 是 39、13+ 是 46、14 是 53、14+ 是 67。參考譜都在 11 以上，所以簡單的譜分數都很低。

不要改成只用左右手成本當總分：它和等級的相關會隨手順規則在 0.56 到 0.75 之間跳動。六面向等權時，換三種手順規則，排名幾乎不變（一致程度 0.99 以上）。

### 5. 分段

用 PELT（找平均值在哪裡改變的演算法）切時間軸：懲罰值 3 × 變異數 × ln(點數)，每段至少 3 秒，切點對齊最近的小節線（以 4 拍為一小節）。原型切出 1–13 段，中位數 5 段。

每段給：分數、和前一段的差、主要配置、最難的一小節。三成以上的音和前面某段相同時（轉向、鏡像也算），再給是哪一段；這種段落很少，473 段裡只有 11 段，所以找重複主要靠「重複配置」。

### 6. 官譜的分析數字

1. 你從 simai wiki 複製譜面文字，存成 `charts-local/<曲名>/maidata.txt`，補上曲名和等級。
2. `npm run library` 算出 `public/library/<id>.json`。
3. commit 這些 JSON。

規則：

- **只能有 `LibraryEntry` 的欄位。** 不放每個音的時間、位置和左右手，因為那就等於譜面本身。
- **不寫爬蟲。** wiki 會擋自動抓取，條款也不准未經同意複製。一首一首補，像 mai-notes 那樣每次幾首。
- **只補機台已經開放的歌**，不放未發布的資訊。
- 補到約 100 張後，可以改用它們的中位數當參考值，簡單的譜才分得開。

## 階段

| 階段 | 做什麼 | 完成條件 |
|---|---|---|
| 0 骨架 | Vite、Vitest、`LICENSE`、第三方授權清單、部署設定、`.gitignore` 加 `charts-local/` | 空白頁在 Pages 上打得開 |
| 1 解析 | `simai/`、`geometry.ts`、測試譜 | 規格例句全過；和 simai.js 的差異都有解釋 |
| 2 左右手 | `hands/` | 短句和鏡像測試全過；做不到的動作在 0.2% 以內 |
| 3 配置 | `patterns/` | 每條規則都有該中和不該中的短句；找得出轉向和鏡像的段落 |
| 4 難度與分段 | `load/` | 時間軸平均等於總分；`reference.json` 重跑結果相同 |
| 5 串接 | `analyze.ts`、Worker、貼上和匯入 | 範例譜和貼上的文字都能在瀏覽器走完全程 |
| 6 官譜數字 | 產生腳本、公開內容檢查、先補 5 首 | 檢查擋得下故意混進去的譜面文字 |
| 7 畫面 | `src/ui/`，照 `design.md` | 四個畫面都能用；桌面和手機寬度都能從貼譜走到改手 |

2 和 3 只依賴 1，可以同時做；4 要等 2 和 3；7 要等 5，其中官譜頁要等 6。匯入支援貼上文字、`maidata.txt`、`.zip` 和 `.adx`（改了副檔名的 zip）。

## 驗證

自動檢查（指令在階段 0 建立，`check:public` 在階段 6）：

- `npm test`：規格例句、手順短句、時間軸平均等於總分；整張譜左右鏡像後，手順成本和分數都要相同。
- `npm run check:public`：`public/library/` 只有規定的欄位；譜面文字只出現在 `tests/` 和 `public/samples/`。每次部署前都要過。
- `npm run diff:simai`：101 張譜和 simai.js 逐個音比，容差 2 毫秒。原型已知的差異有 575 個偽雙押（用反引號寫的微小時間差）、122 個 `#` 時長，還有 14 個對不上；`stardust-ray` 第 156.40 秒那組還沒查出原因。
- `npm run bench`：每張 100 毫秒以內（原型約 60 毫秒）。
- `npm run build && npm run preview`：在瀏覽器貼上和匯入範例譜，確認結果正確，而且過程中沒有把譜面送出去。部署後在正式網址再做一次。

要人做的，程式驗證不了：

- **手順**：請會打的人看至少 30 段短句，標出自己用哪隻手。做完之前，畫面只能說「建議」，不能說「正確」。
- **難度**：官譜補到 30 首以上時，看同一首歌的分數是不是隨難度遞增，再算分數和官方等級的排名相關。
- **部署**：repo 的 Settings → Pages，把 Source 改成 GitHub Actions（只要一次）。

## 先選了、可以改的

- 六個面向等權。
- 使用者貼上的譜只放在記憶體，重新整理就清掉。
- 網站只連 simai wiki 首頁，不逐首連到譜面。
- 不支援 `ma2`（機台內部格式）。
- 沒列入：譜面動畫、慢速循環、音源、分享連結。以後想加動畫的話，`events` 的時間和路徑已經夠用。
