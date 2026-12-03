export default function AiConsumerConnectors({ zh }: { zh: boolean }) {
  return <>
    <details>
      <summary>{zh ? 'Gemini 網頁版與手機版' : 'Gemini on the web and mobile'}</summary>
      <p>{zh
        ? 'Google 目前開放美國境內、年滿 18 歲的個人 Google 帳號使用自訂應用程式。使用者須開啟歷史記錄，並使用英文版 Gemini。'
        : 'Google currently offers custom apps in English to people aged 18 or older in the US who use a personal Google Account and have History turned on.'}</p>
      <ol>
        <li>{zh ? '在電腦開啟 Gemini 網頁版，進入 Settings → Connected Apps。部分帳號會在 Personal Intelligence 裡看到 Connected Apps。'
          : 'On a computer, open Gemini on the web and go to Settings → Connected Apps. Some accounts show Connected Apps under Personal Intelligence.'}</li>
        <li>{zh ? '在 Custom apps 貼上本頁的連線網址，按 Next，依指示連接平常使用的 ChordMaster 帳號。'
          : 'Under Custom apps, paste the connection URL from this page. Select Next and connect the account you use for ChordMaster.'}</li>
        <li>{zh ? '回到網頁或手機對話，輸入 @ 並選擇 ChordMaster。先問「我有哪些歌單？」。'
          : 'In a web or mobile chat, type @, select ChordMaster and ask “Which setlists can I see?”'}</li>
      </ol>
      <p><a href="https://support.google.com/gemini/answer/17209137">{zh ? 'Google 的設定步驟與開放條件' : 'Google’s setup guide and eligibility requirements'}</a></p>
    </details>
    <details>
      <summary>Perplexity</summary>
      <ol>
        <li>{zh ? '在側邊欄打開 Plugins，選 Add custom → Add MCP connector → Remote。'
          : 'Open Plugins in the sidebar. Choose Add custom → Add MCP connector → Remote.'}</li>
        <li>{zh ? '名稱填 ChordMaster，貼上本頁的連線網址。在 Advanced 選 OAuth 和 Streamable HTTP，再按 Add。'
          : 'Name the connector ChordMaster and paste the connection URL from this page. Under Advanced, select OAuth and Streamable HTTP, then choose Add.'}</li>
        <li>{zh ? '點選新增的 ChordMaster，登入後在對話問「用 ChordMaster 列出我的歌單」。組織成員若看不到新增選項，可請 Perplexity 管理員確認連接器設定。'
          : 'Select the new ChordMaster connector to sign in. In a chat, ask “Use ChordMaster to list my setlists.” If Add custom is missing in an organization, ask your Perplexity admin to check connector permissions.'}</li>
      </ol>
      <p><a href="https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors">{zh ? 'Perplexity 遠端連接器說明' : 'Perplexity’s remote connector guide'}</a></p>
    </details>
  </>;
}
