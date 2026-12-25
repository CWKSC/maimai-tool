# 第三方授權

這個 repo 的程式是 MIT（`LICENSE`）。裡面用到別人的東西：

| 東西 | 授權 | 用在哪裡 |
|---|---|---|
| [React](https://github.com/facebook/react) | MIT | 網站。建置時會把打包進去的套件的授權聲明寫進 `licenses.md`，跟網站一起發布 |
| [fflate](https://github.com/101arrowz/fflate) | MIT | 網站，解壓縮用。授權聲明同上 |
| [Barlow](https://github.com/jpt/barlow)（[@fontsource/barlow](https://www.npmjs.com/package/@fontsource/barlow)） | OFL-1.1 | 網站，數字和英文的字型。授權聲明同上 |
| [chika3742/majdata-charts](https://github.com/chika3742/majdata-charts) 的 90 個自製譜檔 | MIT | 測試，在 `tests/corpus/`；其中 4 個是網站的範例譜，在 `public/samples/`。授權聲明是兩邊各自的 `LICENSE.md` |

只在開發時用、不會放進網站的套件列在 `package.json` 的 `devDependencies`。
