# maimai-tool

maimai 譜面分析網站（GitHub Pages，TypeScript + Vite），計畫在 `plan.md`，畫面設計在 `design.md`。

## 公開的 repo

- 這個 repo 是公開的，檔案、commit 訊息、issue、PR 都會被看到。
- 不要放敏感資料：金鑰、token、cookie、帳號、個人資料、本機的絕對路徑。要用的金鑰放 `.env`（不進 git），範例寫在 `.env.example`，只寫名字不寫值。
- 不要寫到其他私人 repo 的任何資訊（名字、程式、文件、設計），除非使用者明確說可以。
- 不放官方譜面（文字、圖、動畫）、音源、封面，因為沒有得到授權；官譜只能放 `plan.md` 列出的分析數字（使用者要的）。
- push 前先跑 `npm run check:public`，因為 push 出去就公開了，GitHub 上的檢查只擋得住部署。

## 工作方式

- 文件、畫面上的字、commit 訊息一律繁體中文；回覆使用者用繁體中文（英文表達更精準處可用英文，思考過程可用英文）；程式的識別字用英文，註解用中文（使用者要的）。
- 使用者沒提的細節不要自己加；得先選一種做法的，告訴使用者選了什麼。
- 沒辦法自動驗證的要說出來，不要寫成做完了。
- 每完成一個階段就 commit，不要全部做完才一起 commit。
- 改了程式就跑 `npm run typecheck` 和 `npm test`。其他檢查見 `plan.md` 的「驗證」。

## 文件怎麼寫

- 保持簡短，一件事只寫在一個地方，其他地方指過去。
- 這份只放每個工作都要知道的。只跟某個資料夾有關的規則，寫在那個資料夾的 `AGENTS.md`，並補齊兩個檔案，讓各個 agent 都會自動載入：
  - 旁邊的 `CLAUDE.md`：只寫 `@AGENTS.md`（Claude Code 用）。
  - `.agents/rules/<資料夾>.md`：用 glob 指到那份 `AGENTS.md`（Antigravity 用），格式：

    ```markdown
    ---
    trigger: glob
    globs: "**/<資料夾>/**"
    description: "<資料夾>：<一句說明>"
    ---
    @[<資料夾>/AGENTS.md](../../<資料夾>/AGENTS.md)
    ```
- 規則寫「做什麼／不要做什麼」加一句為什麼；使用者定的標「使用者要的」，免得之後被改回去。
