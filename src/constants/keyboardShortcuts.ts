import type { AppLanguage } from '../types';
import { QUARTER_BEAT_PUSH } from '../utils/chordModifiers';

export const WORKSPACE_SHORTCUTS = {
  save: 'Control+S Meta+S',
  undo: 'Control+Z Meta+Z',
  redo: 'Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y',
  help: 'Shift+/ Control+/ Meta+/',
  copy: 'Control+C Meta+C',
  paste: 'Control+V Meta+V',
};

export const NOTATION_REST_KEY = 'R';
export const NOTATION_ACCENT_SHORTCUT = 'Shift+V';
export const AUDITION_SHORTCUT = 'Alt+P';

export function isAuditionShortcut(event: KeyboardEvent) {
  return !event.defaultPrevented && !event.isComposing && event.keyCode !== 229
    && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'KeyP';
}

export const NOTATION_REST_SHORTCUTS = {
  quarter: 'Shift+Q',
  half: 'Shift+H',
  whole: 'Shift+W',
} as const;

export const LONGER_DURATION_KEYS = ['ArrowUp', '=', '+'];
export const SHORTER_DURATION_KEYS = ['ArrowDown', '-'];
export const RHYTHM_ADJACENT_NOTE_KEYS = {
  w: { key: 'G', code: 'KeyG' },
  h: { key: 'H', code: 'KeyH' },
  q: { key: 'J', code: 'KeyJ' },
  e: { key: 'K', code: 'KeyK' },
  s: { key: 'L', code: 'KeyL' },
} as const;

export const JIANPU_DURATION_SHORTCUTS = {
  quarter: RHYTHM_ADJACENT_NOTE_KEYS.q,
  eighth: RHYTHM_ADJACENT_NOTE_KEYS.e,
  sixteenth: RHYTHM_ADJACENT_NOTE_KEYS.s,
} as const;

export const CHORD_SYMBOL_OPTIONS = {
  slash: {
    shortcut: 'Alt+/',
    label: { en: 'Insert a beat slash', zh: '插入單拍延拍斜線' },
    detail: { en: 'Carry the preceding chord through this beat.', zh: '讓前一個和弦延續到這一拍。' },
  },
  fill: {
    shortcut: 'Alt+Shift+F',
    label: { en: 'Fill remaining beats with slashes', zh: '補滿延拍斜線' },
    detail: { en: 'Fill empty beats from the current beat to the end of this bar.', zh: '從目前這一拍開始為空拍補上斜線，直到小節結尾。' },
  },
  repeat: {
    shortcut: '%',
    label: { en: 'Repeat previous bar', zh: '重複前一小節' },
    detail: { en: 'Replace this entire bar with a mark that repeats the previous bar.', zh: '以重複記號取代本小節的和弦，演奏時沿用上一小節。' },
  },
  quarter: {
    shortcut: `${NOTATION_REST_SHORTCUTS.quarter} ${NOTATION_REST_KEY}`,
    label: { en: 'Quarter rest', zh: '四分休止' },
    detail: { en: 'Insert a one-beat rest at the current beat.', zh: '在目前拍放入一拍的休止。' },
  },
  half: {
    shortcut: NOTATION_REST_SHORTCUTS.half,
    label: { en: 'Half rest', zh: '二分休止' },
    detail: { en: 'Insert a two-beat rest starting at the current beat.', zh: '從目前拍開始休止兩拍。' },
  },
  whole: {
    shortcut: NOTATION_REST_SHORTCUTS.whole,
    label: { en: 'Whole-bar rest', zh: '全休止' },
    detail: { en: 'Replace all chords in this bar with a full-bar rest.', zh: '以全休止取代本小節的和弦。' },
  },
  multi: {
    shortcut: 'Alt+Shift+0',
    label: { en: 'Enter multi-measure rest count', zh: '輸入多小節休止數量' },
    detail: { en: 'On the first beat of an empty bar, enter 1–999 bars of rest.', zh: '在空白小節的第一拍輸入休止的小節數（1–999）。' },
  },
} as const;

export const CHORD_FUNCTION_SHORTCUTS = {
  time: 'Alt+Shift+H',
  key: 'Alt+Shift+K',
  quality: 'Alt+Shift+Q',
  inputMode: 'Alt+Shift+D',
  subdivisions: 'Alt+Shift+S',
  special: 'Alt+Shift+R',
  articulation: 'Alt+Shift+A',
  ending: 'Alt+Shift+E',
  navigation: 'Alt+Shift+N',
  barline: 'Alt+Shift+L',
  structure: 'Alt+Shift+M',
  bar: 'Alt+Shift+W',
} as const;

export const CHORD_ARTICULATION_OPTIONS = ([
  {
    modifier: '<', code: 'Comma', key: ',', shift: false,
    label: { en: 'Push', zh: '搶拍' },
    description: { en: 'Play the chord half a beat early. Press again to remove the mark.', zh: '提前半拍演奏這個和弦。再按一次移除記號。' }
  },
  {
    modifier: QUARTER_BEAT_PUSH, code: 'Comma', key: ',', shift: true,
    label: { en: 'Quarter-beat push', zh: '提前 ¼ 拍' },
    description: { en: 'Play the on-beat chord a quarter beat early. Press again to remove the mark.', zh: '將正拍上的和弦提前四分之一拍。再按一次移除記號。' }
  },
  {
    modifier: '>', code: 'Period', key: '.', shift: false,
    label: { en: 'Pull', zh: '拖拍' },
    description: { en: 'Play the chord half a beat late. Press again to remove the mark.', zh: '延後半拍演奏這個和弦。再按一次移除記號。' }
  },
  {
    modifier: '^', code: 'Digit6', key: '6', shift: true,
    label: { en: 'Accent', zh: '重音' },
    description: { en: 'Add an accent to the chord. Press again to remove the mark.', zh: '在這個和弦加上重音記號。再按一次移除。' }
  },
  {
    modifier: '~', code: 'Backquote', key: '`', shift: true,
    label: { en: 'Fermata', zh: '延長記號' },
    description: { en: 'Mark this chord to be held longer in performance. Press again to remove the mark.', zh: '加上延長記號，提示演奏時延長這個和弦。再按一次移除。' }
  }
] as const).map(option => ({
  ...option,
  shortcuts: [
    ...(option.modifier === '^' ? [NOTATION_ACCENT_SHORTCUT] : []),
    `Alt+${option.shift ? 'Shift+' : ''}${option.key}`
  ]
}));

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

const chordFunctionHelp: KeyboardShortcutEntry[] = ([
  ['time', 'Choose the bar time signature', '選擇小節拍號'],
  ['key', 'Choose a key change for this bar', '設定小節轉調'],
  ['quality', 'Choose a chord type', '選擇和弦種類'],
  ['inputMode', 'Switch between letter and number chords', '切換字母與數字和弦'],
  ['subdivisions', 'Show or hide chords and rests within beats', '展開或收起拍內和弦與休止'],
  ['special', 'Choose rests and whole-bar symbols', '選擇休止符與整小節符號'],
  ['articulation', 'Choose a chord articulation', '選擇演奏記號'],
  ['ending', 'Choose a repeat ending', '選擇房子記號'],
  ['navigation', 'Choose a navigation marker', '選擇導引記號'],
  ['barline', 'Choose barline and repeat marks', '選擇小節線與反覆'],
  ['structure', 'Open bar actions', '開啟小節操作'],
  ['bar', 'Enter chords for a whole bar', '開啟整小節輸入'],
] as const).map(([action, en, zh]) => ({
  keys: [CHORD_FUNCTION_SHORTCUTS[action].replace(/^Alt/, 'Option/Alt').replaceAll('+', ' + ')],
  action: { en, zh },
  context: { en: 'Chord mode', zh: '和弦模式' },
}));

const chordSymbolHelp: KeyboardShortcutEntry[] = (['slash', 'fill', 'repeat', 'multi'] as const)
  .map((name) => {
    const { shortcut, label, detail } = CHORD_SYMBOL_OPTIONS[name];
    return {
      keys: [...(name === 'slash' ? ['/'] : []), shortcut.replace(/^Alt/, 'Option/Alt').replaceAll('+', ' + ')],
      action: label,
      context: name === 'slash'
        ? { en: `Press / in the rests and symbols picker. ${detail.en}`, zh: `在休止符與整小節符號選單按 /。 ${detail.zh}` }
        : { en: `Chord mode. ${detail.en}`, zh: `和弦模式。 ${detail.zh}` },
    };
  });

const sharedRestHelp: KeyboardShortcutEntry[] = (['quarter', 'half', 'whole'] as const).map(duration => ({
  keys: [NOTATION_REST_SHORTCUTS[duration].replaceAll('+', ' + ')],
  action: CHORD_SYMBOL_OPTIONS[duration].label,
  context: { en: 'Chord and rhythm modes.', zh: '和弦與節奏模式共用。' },
}));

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
        keys: ['Option/Alt + C', 'Option/Alt + R', 'Option/Alt + J', 'Option/Alt + T'],
        action: { en: 'Switch between Chords, Rhythm, Jianpu, and Text modes', zh: '快速切換和弦（C）、節奏（R）、簡譜（J）、文字（T）模式' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['Backspace', 'Delete'],
        action: { en: 'Delete selected whole bars', zh: '刪除選取的完整小節' },
        context: { en: 'Select bars with Ctrl/Cmd + click; Undo restores the whole selection in one step', zh: '以 Ctrl/Cmd + 點選多選小節；可一次復原整批刪除' }
      },
      {
        keys: [NOTATION_REST_KEY],
        action: { en: 'Insert a rest', zh: '輸入休止符' },
        context: { en: 'Chords and rhythm: quarter rest. Jianpu: uses the current duration.', zh: '和弦與節奏輸入四分休止符。簡譜使用目前時值。' }
      },
      ...sharedRestHelp,
      {
        keys: [RHYTHM_ADJACENT_NOTE_KEYS.w.key, RHYTHM_ADJACENT_NOTE_KEYS.h.key, RHYTHM_ADJACENT_NOTE_KEYS.q.key, RHYTHM_ADJACENT_NOTE_KEYS.e.key],
        action: { en: 'Enter rests with the duration row in the chord keyboard', zh: '用同排時值鍵輸入和弦休止符' },
        context: {
          en: 'In the focused rests and whole-bar symbols picker: G for whole bar, H for half, J for quarter, and K for eighth on an editable &.',
          zh: '焦點在和弦的休止符選單內時，G 為全小節、H 二分、J 四分，選取可編輯的 & 時可用 K 輸入八分休止。'
        }
      },
      {
        keys: [...LONGER_DURATION_KEYS, ...SHORTER_DURATION_KEYS],
        action: { en: 'Change the duration of the selected chord rest', zh: '調整選取的和弦休止符時值' },
        context: {
          en: 'Press R for a quarter rest, then use ↑ / = to lengthen or ↓ / − to shorten. Stops before other chords.',
          zh: '先按 R 輸入四分休止。↑ 或 = 拉長，↓ 或 − 縮短。延長時保留同小節的其他和弦。'
        }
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
        keys: [AUDITION_SHORTCUT.replace('+', ' + ')],
        action: { en: 'Play or stop the selected audition range', zh: '開始或停止目前範圍的和弦試聽' },
        context: { en: 'On the chart or in the chord editor.', zh: '適用於看譜及和弦編輯。' }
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
      ...chordSymbolHelp,
      ...chordFunctionHelp,
      ...CHORD_ARTICULATION_OPTIONS.map(({ shortcuts, label, description }) => ({
        keys: shortcuts.map(shortcut => shortcut.replace(/^Alt/, 'Option/Alt').replaceAll('+', ' + ')),
        action: label,
        context: {
          en: `With a chord selected. ${description.en}`,
          zh: `選取和弦後可用。${description.zh}`
        },
      })),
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
        keys: Object.values(RHYTHM_ADJACENT_NOTE_KEYS).map(({ key }) => key),
        action: { en: 'Enter rhythm notes on adjacent keys', zh: '用相鄰鍵輸入節奏音符' },
        context: { en: 'Left to right: whole, half, quarter, eighth, sixteenth.', zh: '從左到右依序輸入全、二分、四分、八分、十六分音符。' }
      },
      {
        keys: Object.values(RHYTHM_ADJACENT_NOTE_KEYS).map(({ key }) => `Shift + ${key}`),
        action: { en: 'Enter rhythm rests on adjacent keys', zh: '用相鄰鍵輸入對應時值的休止符' }
      },
      {
        keys: ['1', '2', '4', '8', '6', 'W', 'H', 'Q', 'E', 'S'],
        action: { en: 'Insert whole, half, quarter, eighth, or sixteenth note (add Shift with W–S for rests)', zh: '輸入全（1）、二分（2）、四分（4）、八分（8）或十六分（6）音符（亦支援 W/H/Q/E/S；加 Shift 為休止）' }
      },
      {
        keys: ['0', `Shift + ${NOTATION_REST_KEY}`],
        action: { en: 'Toggle the current note or rest', zh: '切換目前音符與同值休止符' },
        context: { en: 'In an empty position, inserts a quarter rest.', zh: '空白處會輸入四分休止符。' }
      },
      {
        keys: [...LONGER_DURATION_KEYS, ...SHORTER_DURATION_KEYS],
        action: { en: 'Lengthen or shorten the current note or rest by one duration step', zh: '拉長（↑／=／+）或縮短（↓／−）目前音符或休止符的時值一級' },
        context: { en: 'Preview quick editor', zh: '預覽快捷編輯' }
      },
      {
        keys: ['.'],
        action: { en: 'Toggle dot', zh: '切換附點' }
      },
      {
        keys: ['/'],
        action: { en: 'Insert a rhythmic slash', zh: '輸入節奏佔用拍' }
      },
      {
        keys: [NOTATION_ACCENT_SHORTCUT.replace('+', ' + '), '^'],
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
        keys: Object.values(JIANPU_DURATION_SHORTCUTS).map(({ key }) => key),
        action: { en: 'Set quarter, eighth, or sixteenth duration', zh: '設定四分、八分或十六分時值' }
      },
      {
        keys: ['Q', 'E', 'S'],
        action: { en: 'Return to quarter duration (Q), or toggle eighth (E) and sixteenth (S) durations', zh: '回到四分（Q），或切換八分（E）、十六分（S）時值' }
      },
      {
        keys: ['ArrowUp', 'H', 'ArrowDown'],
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
  },
  {
    id: 'reference',
    title: { en: 'Reference player', zh: '參考音源' },
    shortcuts: [
      { keys: ['K'], action: { en: 'Play or pause the recording', zh: '播放或暫停音源' }, context: { en: 'Click the player first', zh: '先點一下播放器' } },
      { keys: ['J', 'L'], action: { en: 'Back or forward 5 seconds', zh: '倒退或前進 5 秒' } },
      { keys: ['-', '='], action: { en: 'Slow down or speed up by 5%', zh: '放慢或加快 5%' } },
      { keys: ['[', ']'], action: { en: 'Set loop start (A) or end (B)', zh: '設定循環起點 A 或終點 B' } },
      { keys: ['\\'], action: { en: 'Loop this section or stop looping', zh: '循環這段或停止循環' } },
      { keys: ['M'], action: { en: 'Mark or fix the section start at the current position', zh: '在目前位置標記或校正段落起點' } }
    ]
  }
];
