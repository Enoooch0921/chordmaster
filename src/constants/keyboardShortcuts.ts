import type { AppLanguage } from '../types';

export const WORKSPACE_SHORTCUTS = {
  save: 'Control+S Meta+S',
  undo: 'Control+Z Meta+Z',
  redo: 'Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y',
  help: 'Shift+/ Control+/ Meta+/',
  copy: 'Control+C Meta+C',
  paste: 'Control+V Meta+V',
};

const arrows: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowDown: '↓', ArrowUp: '↑' };

export function shortcutKeyLabel(key: string, mac: boolean, zh: boolean) {
  switch (key) {
    case 'Ctrl/Cmd': return mac ? '⌘' : 'Ctrl';
    case 'Meta': return mac ? '⌘' : 'Meta';
    case 'Control': return mac ? '⌃' : 'Ctrl';
    case 'Option/Alt': case 'Alt': return mac ? '⌥' : 'Alt';
    case 'Shift': return mac ? '⇧' : 'Shift';
    case 'Escape': return 'Esc';
    case 'Space': return zh ? '空白鍵' : 'Space';
    case 'click': return zh ? '點選' : 'Click';
    default: return arrows[key] ?? key;
  }
}

export interface KeyboardShortcutEntry {
  keys: string[];
  action: Record<AppLanguage, string>;
  context?: Record<AppLanguage, string>;
}

export interface KeyboardShortcutSection {
  id: string;
  title: Record<AppLanguage, string>;
  description?: Record<AppLanguage, string>;
  shortcuts: KeyboardShortcutEntry[];
}

export const KEYBOARD_SHORTCUT_SECTIONS: KeyboardShortcutSection[] = [
  {
    id: 'global',
    title: { en: 'Global', zh: '全站' },
    description: {
      en: 'Available from most screens unless you are typing in a text field.',
      zh: '大多數畫面都可使用；正在文字欄位輸入時會避免攔截普通字元。'
    },
    shortcuts: [
      {
        keys: ['?', 'Shift + /', 'Ctrl/Cmd + /'],
        action: { en: 'Open keyboard shortcuts', zh: '開啟快捷鍵清單' }
      },
      {
        keys: ['Ctrl/Cmd + S'],
        action: { en: 'Save the library', zh: '儲存歌庫' }
      },
      {
        keys: ['Ctrl/Cmd + Z'],
        action: { en: 'Undo', zh: '復原' },
        context: { en: 'Workspace actions and score edits; swipe left with three fingers on iPhone/iPad. Text fields keep native undo.', zh: '工作區操作與譜面編輯；iPhone／iPad 可三指左滑。文字欄位保留原生撤銷。' }
      },
      {
        keys: ['Ctrl/Cmd + Shift + Z', 'Ctrl/Cmd + Y'],
        action: { en: 'Redo', zh: '重做' },
        context: { en: 'Swipe right with three fingers on iPhone/iPad. History keeps the latest 50 actions for this account and library on this device.', zh: 'iPhone／iPad 可三指右滑；此裝置按帳號與曲庫分開保留最近 50 步。' }
      },
      {
        keys: ['Esc'],
        action: { en: 'Close panels or finish the active quick editor', zh: '關閉面板，或完成目前的快捷編輯' }
      }
    ]
  },
  {
    id: 'performance',
    title: { en: 'Performance Mode', zh: '演出模式' },
    shortcuts: [
      {
        keys: ['Space', 'Enter', 'ArrowRight', 'ArrowDown', 'PageDown'],
        action: { en: 'Next page', zh: '下一頁' }
      },
      {
        keys: ['Shift + Space', 'ArrowLeft', 'ArrowUp', 'PageUp'],
        action: { en: 'Previous page', zh: '上一頁' }
      },
      {
        keys: ['Esc'],
        action: { en: 'Exit performance mode', zh: '離開演出模式' }
      }
    ]
  },
  {
    id: 'preview',
    title: { en: 'Preview Quick Edit', zh: '預覽快捷編輯' },
    description: {
      en: 'These apply after clicking a bar in the preview sheet.',
      zh: '點選預覽譜面的小節進入快捷編輯後可使用。'
    },
    shortcuts: [
      {
        keys: ['Ctrl/Cmd + click', 'Shift + click'],
        action: { en: 'Select individual measures or a continuous range', zh: '逐一多選小節，或連續選取首尾之間的小節' }
      },
      {
        keys: ['Ctrl/Cmd + C'],
        action: { en: 'Copy complete selected or hovered measures', zh: '複製選取或滑鼠所在的完整小節' },
        context: { en: 'Whole-bar selection takes priority; text selection keeps normal copy', zh: '整小節選取優先；選取文字時維持文字複製' }
      },
      {
        keys: ['Ctrl/Cmd + V'],
        action: { en: 'Choose measures, chords, rhythm or jianpu to paste', zh: '選擇貼上小節、和弦、節奏或簡譜' },
        context: { en: 'Choose content before pasting into the hovered or selected destination; Escape cancels', zh: '選擇內容後貼到滑鼠所在或選取的小節；Escape 取消' }
      },
      {
        keys: ['Ctrl/Cmd + D'],
        action: { en: 'Duplicate selected measures right after the selection', zh: '在最後一個選取小節後重複整組小節' },
        context: { en: 'Select bars with Ctrl/Cmd + click or Shift + click; Undo restores in one step', zh: '先多選小節再按 Ctrl/Cmd + D，可一步復原' }
      },
      {
        keys: ['Option/Alt + C / R / J / T'],
        action: { en: 'Switch between Chords, Rhythm, Jianpu, and Text modes', zh: '快速切換和弦（C）、節奏（R）、簡譜（J）、文字（T）模式' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['Backspace', 'Delete'],
        action: { en: 'Delete selected whole bars', zh: '刪除選取的完整小節' },
        context: { en: 'Select bars with Ctrl/Cmd + click; Undo restores the whole selection in one step', zh: '以 Ctrl/Cmd + 點選多選小節；可一次復原整批刪除' }
      },
      {
        keys: ['Space'],
        action: { en: 'Move to the next beat or notation position', zh: '移到下一拍或下一個記譜位置' }
      },
      {
        keys: ['ArrowLeft', 'ArrowRight'],
        action: { en: 'Move to the previous or next beat', zh: '移到前一拍或下一拍' },
        context: { en: 'Chord mode', zh: '和弦模式' }
      },
      {
        keys: ['Enter'],
        action: { en: 'Move to the next bar', zh: '移到下一小節' }
      },
      {
        keys: ['Alt + P'],
        action: { en: 'Play or stop the selected audition range', zh: '開始或停止目前範圍的和弦試聽' },
        context: { en: 'Chord editor. Tab from the play button to choose the range.', zh: '和弦編輯器。從播放鍵按 Tab 可選擇試聽範圍。' }
      },
      {
        keys: ['Tab', 'Shift + Tab'],
        action: { en: 'Move to the next or previous beat', zh: '移到下一拍或前一拍' },
        context: { en: 'Chord input: Tab goes forward; Shift + Tab goes back', zh: '和弦輸入：Tab 往後，Shift + Tab 往前' }
      },
      {
        keys: ['&'],
        action: { en: 'Enter a chord on the second half of this beat', zh: '輸入目前這拍的後半拍和弦' },
        context: { en: 'Chord mode', zh: '和弦模式' }
      },
      {
        keys: ['Option/Alt + ArrowLeft', 'Option/Alt + ArrowRight'],
        action: { en: 'Nudge the selected chord by half a beat (add Shift for 16th)', zh: '將目前和弦向左或向右微調半拍（加 Shift 為十六分拍）' },
        context: { en: 'Chord mode, including adjacent bars in the same section', zh: '和弦模式，可將 3& 移到第 3 或第 4 拍，也可跨到同段的相鄰小節' }
      },
      {
        keys: ['Shift + Space'],
        action: { en: 'Insert a beat before the current beat', zh: '在目前拍前插入一拍' },
        context: { en: 'Chord mode', zh: '和弦模式' }
      },
      {
        keys: ['Shift + Enter'],
        action: { en: 'Insert a bar before the current bar', zh: '在目前小節前插入小節' },
        context: { en: 'Chord mode', zh: '和弦模式' }
      },
      {
        keys: ['Shift + ArrowLeft', 'Shift + ArrowRight'],
        action: { en: 'Move to the previous or next bar', zh: '移到前一小節或下一小節' },
        context: { en: 'Chord mode', zh: '和弦模式' }
      },
      {
        keys: ['[', ']'],
        action: { en: 'Toggle repeat start or repeat end', zh: '切換反覆開始或反覆結束' }
      },
      {
        keys: ['\\', '|'],
        action: { en: 'Cycle barline: double after, double before, final, normal', zh: '循環小節線：後雙、前雙、終止、一般' }
      },
      {
        keys: ['Option/Alt + 1-9'],
        action: { en: 'Toggle a repeat ending number on the current bar', zh: '切換目前小節的房子記號數字' },
        context: { en: 'Chord mode; 1 then 2 becomes 1,2, pressing 2 again removes it', zh: '和弦模式；先 1 再 2 會變成 1,2，再按 2 會取消 2' }
      },
      {
        keys: ['%'],
        action: { en: 'Write repeat-previous-bar symbol', zh: '輸入重複前一小節符號' },
        context: { en: 'Chord mode', zh: '和弦模式' }
      },
      {
        keys: ['Backspace', 'Delete'],
        action: { en: 'Delete content at the cursor, or remove an empty bar', zh: '刪除游標位置內容，或移除空白小節' }
      }
    ]
  },
  {
    id: 'rhythm',
    title: { en: 'Rhythm', zh: '節奏' },
    shortcuts: [
      {
        keys: ['1', '2', '4', '8', '6', 'W', 'H', 'Q', 'E', 'S'],
        action: { en: 'Insert whole, half, quarter, eighth, or sixteenth note (add Shift with W–S for rests)', zh: '輸入全（1）、二分（2）、四分（4）、八分（8）或十六分（6）音符（亦支援 W/H/Q/E/S；加 Shift 為休止）' }
      },
      {
        keys: ['0', 'R'],
        action: { en: 'Toggle the current note/rest (0), or insert a quarter rest (R)', zh: '按 0 將目前／剛輸入的音符切換為同值休止符（空白處插入四分休止）；R 插入四分休止' }
      },
      {
        keys: ['ArrowUp', '+', 'ArrowDown', '-'],
        action: { en: 'Lengthen or shorten the current note or rest by one duration step', zh: '拉長（↑ / +）或縮短（↓ / -）目前音符或休止符的時值一級' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['.', 'D'],
        action: { en: 'Toggle dot', zh: '切換附點' }
      },
      {
        keys: ['^'],
        action: { en: 'Toggle accent', zh: '切換重音' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['T', '~'],
        action: { en: 'Toggle tie', zh: '切換連結線' }
      },
      {
        keys: ['3'],
        action: { en: 'Toggle triplet on the current note/rest (or insert quarter triplet on empty bar)', zh: '將目前音符切換為三連音（空白處插入四分三連音）' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['X'],
        action: { en: 'Cycle cross notehead (solid → × → ×↑)', zh: '循環切換叉形音頭（實心 → × → ×↑）' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['%'],
        action: { en: 'Repeat previous bar rhythm', zh: '沿用前一小節的節奏' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['Home', 'End'],
        action: { en: 'Move to the beginning or end of the rhythm bar', zh: '移到節奏小節開頭或結尾' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['Ctrl/Cmd + C', 'Ctrl/Cmd + V'],
        action: { en: 'Copy or paste rhythm', zh: '複製或貼上節奏' },
        context: { en: 'Rhythm field', zh: '節奏欄位' }
      }
    ]
  },
  {
    id: 'jianpu',
    title: { en: 'Jianpu', zh: '簡譜' },
    shortcuts: [
      {
        keys: ['1-7', '0', '-'],
        action: { en: 'Insert notes, rest, or hold', zh: '輸入音符、休止或延音' }
      },
      {
        keys: ['Q', 'E', 'S'],
        action: { en: 'Set quarter, eighth, or sixteenth duration', zh: '設定四分、八分或十六分時值' }
      },
      {
        keys: ['ArrowUp', 'H', 'ArrowDown', 'L'],
        action: { en: 'Toggle high or low octave (Shift + ArrowUp/ArrowDown steps −2..+2 and adjusts the previous note)', zh: '切換高八度或低八度（Shift + ↑/↓ 可連升／降 −2..+2 並直接修飾剛打完的前一音）' }
      },
      {
        keys: ['#', 'B'],
        action: { en: 'Toggle sharp or flat', zh: '切換升記號或降記號' }
      },
      {
        keys: ['.'],
        action: { en: 'Toggle dot', zh: '切換附點' }
      },
      {
        keys: ['T', 'Shift + T'],
        action: { en: 'Toggle slur or triplet', zh: '切換圓滑線或三連音' }
      },
      {
        keys: ['ArrowLeft', 'ArrowRight'],
        action: { en: 'Move between jianpu notes or positions', zh: '在簡譜音符或位置間移動' }
      },
      {
        keys: ['Ctrl/Cmd + C', 'Ctrl/Cmd + V'],
        action: { en: 'Copy or paste jianpu', zh: '複製或貼上簡譜' },
        context: { en: 'Jianpu field', zh: '簡譜欄位' }
      }
    ]
  },
  {
    id: 'fields',
    title: { en: 'Fields And Menus', zh: '欄位與選單' },
    shortcuts: [
      {
        keys: ['Enter'],
        action: { en: 'Commit the active title, metadata, tempo, time signature, or whole-bar input', zh: '套用正在編輯的標題、資訊、速度、拍號或整小節輸入' }
      },
      {
        keys: ['ArrowUp', 'ArrowDown'],
        action: { en: 'Step tempo, time signature, capo, key options, or suggestions', zh: '調整速度、拍號、Capo、調號選項或建議項目' }
      },
      {
        keys: ['Shift + ArrowUp', 'Shift + ArrowDown'],
        action: { en: 'Use the larger tempo step or denominator step', zh: '使用較大的速度步進，或調整拍號分母' }
      },
      {
        keys: ['Enter', 'Space'],
        action: { en: 'Choose a key or capo option', zh: '選擇調號或 Capo 選項' },
        context: { en: 'Picker menus', zh: '選單' }
      },
      {
        keys: ['Esc'],
        action: { en: 'Close picker menus and edit panels', zh: '關閉選單與編輯面板' }
      }
    ]
  }
];
