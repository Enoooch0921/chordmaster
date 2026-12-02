<p align="center">
  <img src="public/logo.svg" alt="ChordMaster" width="88" height="88">
</p>

<h1 align="center">ChordMaster</h1>

<p align="center">從排歌、練習到現場演出，讓敬拜團在同一份歌單裡協作。</p>

<p align="center">
  <a href="https://enoooch0921.github.io/chordmaster/">開啟 ChordMaster</a> ·
  <a href="docs/README.md">使用與開發文件</a> ·
  <a href="https://github.com/Enoooch0921/chordmaster/releases/latest">版本更新</a> ·
  <a href="https://github.com/Enoooch0921/chordmaster/issues">回報問題</a>
</p>

<p align="center">
  <a href="https://github.com/Enoooch0921/chordmaster/actions/workflows/deploy.yml"><img src="https://github.com/Enoooch0921/chordmaster/actions/workflows/deploy.yml/badge.svg" alt="GitHub Pages 發佈狀態"></a>
</p>

## 一份歌單，照顧不同的演出角色

ChordMaster 是支援手機、平板與電腦的歌曲庫、歌單及看譜工作區。可以先在本機使用，登入後同步個人資料，或與團隊共用曲庫與歌單。

| 工作 | 可以做什麼 |
| --- | --- |
| 找歌、排歌 | 搜尋歌名與歌詞、查看命中片段、收藏與最近使用、篩選 Key／BPM／拍號，拖曳安排歌序。 |
| 準備譜面 | 直接在預覽編輯和弦、節奏與簡譜；調整段落、曲序、Key、Capo 及演出註記。 |
| 看譜演出 | 全螢幕閱讀、切歌與翻頁；歌單保留各次演出的設定，個人顯示偏好不干擾其他團員。 |
| 歌詞閱讀 | 每首歌可用雙指調整字級，依畫面安排欄位；支援中英對照、原唱語言與獨立 A4 列印版面。 |
| 鼓手練習 | 精簡歌名、TAP 測速、節拍器及音色設定；快速停止、重開與切歌。 |
| 團隊協作 | 曲庫與歌單權限、來源版本比對、公開唯讀分享，以及 JSON 備份與 PDF 匯出。 |

### 從這裡開始

1. 在「歌曲」找到需要的歌曲，或匯入自己的歌譜。
2. 建立歌單、加入歌曲，設定這次演出的順序、調性與曲序。
3. 按角色選擇樂譜、歌詞或鼓手模式，準備好後進入演出模式。

歌單內的編輯會保留為該次演出的版本。將改動同步回曲庫是獨立操作，會先比對來源與差異；詳見[歌單來源版本](docs/setlist-source-versions.md)。

## 最新版本 · 0.12.81

- 節奏輸入的三角形對準選取的音符頭或休止符，選到空位時則標示插入位置。弱起拍和多聲部也會在編輯中的聲部顯示游標。

- 和弦、簡譜與節奏鍵盤共用編輯操作列。手機可一邊看譜，一邊輸入、切換位置、複製貼上或刪除。
- 「拍內和弦」、「字母和弦」與「數字和弦」直接標示用途。「整小節」保持單行，點鍵輸入的 sus 等和弦記號可以一次刪除。

- 演奏記號新增「提前 ¼ 拍」箭頭。把 D 寫在第 2 拍並選這個箭頭，整小節試聽會在 1a 換成 D。

- 離線時的團隊歌單與譜面修改保留在本機。重連後要按「儲存修改」，並通過最新的團隊角色和歌單指派檢查，才會上傳。
- 重連後不會補送斷線前尚未送出的共享歌單操作。

- 共享歌單的歌曲設定開著時也會檢查權限。降為檢視者後關閉編輯器，已移除且無其他授權時回到歌單列表。
- 降權或移除與儲存同時發生時，由資料庫依交易順序決定。權限先撤回，歌曲資訊、BPM、Key、曲序及排序變更就不會寫入。
- 無編輯權的共享歌單排序無法再復原或重做。若儲存因權限變動被拒，會重新載入最新權限。

- 同時有歌單和專案授權時，可分開退出。只要還有一種授權，就會留在同一首歌。
- 正在看的共享歌單失去所有授權時，回到歌單列表。
- 停止分享會撤回對應的邀請及成員授權。個人 Capo 設定會保留。

- 共享歌單管理員可從歌曲列的選單將歌曲上移或下移，也可復原排序。
- 共享歌單的小節編號設定依登入帳號記住。重新開啟歌單時會一起載入個人的 Capo 設定。
- 只可為目前有權查看的歌單歌曲儲存個人 Capo。

- 共享歌單管理員可從歌曲列或工具列調整本場 BPM。儲存失敗時保留輸入，可直接重試。
- 共享專案的查看成員、調整角色與移除成員使用相同權限。已歸檔的共享歌單標示為僅供檢視。

- 歌譜試聽可升降半音並調整 BPM。歌譜與歌詞練唱共用同一首歌的臨時設定，停止或播完後恢復原設定。

- 譜面的相同詞曲與翻譯署名只顯示一次。
- 共享歌單管理員可在右上角「歌曲設定」編輯本場曲序與歌曲資訊。

- 可判斷拍位的小節直接顯示和弦，只有仍需人工核對的拍位會顯示提示。
- 在待確認標註上按右鍵，或在觸控螢幕上長按，即可選擇「刪除標註」。刪除後可按「撤銷」復原。

修正 Safari 跨小節拖曳和弦時誤觸「已複製 1 小節的完整小節」的問題。拖曳會保留剪貼簿內容，放手後仍可按 ⌘C 複製小節。

在譜面抓住 3& 的和弦，往左拖回第 3 拍，或往右拖到第 4 拍。也能跨小節移動。落點已有和弦時，兩顆和弦都保留原位。拖進垃圾桶刪除後可按撤銷。

在譜面左右拖曳和弦即可換拍。遇到拍位待核的小節，可採用建議拍位，一次確認本曲內調性、拍號與和弦順序相同的待核小節。

打開歌單後點「多選移除」，勾選歌曲再確認移出。歌曲會保留在歌曲庫，可用「撤銷」恢復整批。本版也更新了確認窗、通知、選單動態和深色模式細節。

裝置儲存空間不足時仍可切換團隊。NAS 暫時無法讀取時，可唯讀開啟已有副本的曲庫，恢復連線後會重新確認權限並載入最新譜面。

已登入的手機遇到 NAS 忙碌或連線逾時時，會保留帳號並自動重試。從主畫面重新開啟時，可以先查看已快取的曲庫。

在「歌詞」畫面點「練唱」，完整歌詞會標出當前段落。點段落一次可在段尾跳轉，再點同一段就立即跳轉。未設定曲序時依譜面與 D.S.、Coda 記號走。練唱沿用原本的字型、欄數和分頁。看譜時可從「試聽」選擇「按曲序播完整首」。若使用藍牙耳機時畫面仍比聲音早，可從播放鍵旁的設定調高「畫面延遲」。

[成員權限說明](docs/team-permissions.md) · [完整更新紀錄](CHANGELOG.md)

## 本機開發

需求：**Node.js 22** 與 npm，與 GitHub Actions 使用的版本一致。

```bash
git clone https://github.com/Enoooch0921/chordmaster.git
cd chordmaster
npm ci
npm run dev
```

開啟 [localhost:3000](http://localhost:3000)。未設定後端時可使用本機工作區；資料存於瀏覽器 IndexedDB，建議定期匯出 JSON 備份。

若要開發登入、同步或分享功能，將 `.env.example` 複製為 `.env.local`，填入自己後端的公開用戶端設定。`VITE_` 變數會進入前端，勿填入管理金鑰。正式站使用教會 NAS 的 self-hosted Supabase；維護前請先閱讀 [AGENTS.md](AGENTS.md) 與[後端設定文件](docs/supabase-setup.md)。

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 啟動開發伺服器。 |
| `npm run lint` | TypeScript 型別檢查。 |
| `npm run test:run` | 執行完整 Vitest 測試。 |
| `npm run build` | 建置 GitHub Pages 網頁，輸出至 `dist/`。 |
| `npm run build:ipad` | 建置 Capacitor 使用的網頁資產。 |
| `npm run ipad:sync` | 建置並同步至 iOS 專案。 |
| `npm run ipad:open` | 在 Xcode 開啟 iPad 專案；執行需要完整 Xcode 與簽署設定。 |

## 文件與專案結構

[文件索引](docs/README.md)集中整理操作指南、資料同步與發佈紀錄。

```text
src/          React 介面、音樂資料模型、互動與測試
public/       圖示、離線 Service Worker 與音訊資源
ios/          Capacitor iPad 專案
supabase/     資料庫 migration 與 Edge Functions
docs/         操作指南、實作說明與版本紀錄
.github/      自動檢查與 GitHub Pages 發佈流程
```

主要使用 React 19、TypeScript、Vite、Tailwind CSS、Motion、Supabase 與 Capacitor。

推送至 `main` 後，GitHub Actions 依序執行型別檢查、測試與建置，再發佈至 GitHub Pages。網頁發佈不會自動變更 NAS 資料庫，也不會發佈原生 iPad App。

## 回報與使用範圍

遇到問題時，請在 [Issues](https://github.com/Enoooch0921/chordmaster/issues) 提供裝置、瀏覽器、版本及重現步驟；截圖請避開私人歌單與帳號資訊。

瀏覽器模擬測試不代表所有實體裝置皆已驗證，特別是 iPad／iPhone 的背景音訊與鎖屏操作。YouTube 參考播放器不直接改變音訊音高。

本儲存庫目前未設定開源授權；曲譜與歌詞的權利歸各自權利人所有。
