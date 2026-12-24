# src/core

解析和分析的純邏輯，畫面在 `src/ui`。

- 不要用 DOM、網路、時間、亂數，因為同樣的輸入一定要得到同樣的輸出，也要能在 Worker 和 Node 裡跑。
- `import` 要寫 `.ts`，因為 `scripts/` 直接用 Node 跑這裡的程式。
- 輸出格式只定義在 `types.ts`。
