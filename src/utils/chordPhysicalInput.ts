const chordPunctuation: Readonly<Record<string, readonly [string, string]>> = {
  Backquote: ['', '~'],
  Comma: ['', '<'],
  Period: ['.', '>'],
  Slash: ['/', ''],
  Minus: ['-', '_'],
  Equal: ['', '+'],
  Digit3: ['3', '#'],
  Digit6: ['6', '^'],
  Digit9: ['9', '('],
  Digit0: ['0', ')'],
  NumpadAdd: ['+', '+'],
  NumpadSubtract: ['-', '-'],
  NumpadDivide: ['/', '/'],
  NumpadDecimal: ['.', '.'],
};

/** Recover chord text from a US-position physical key when an IME masks its character. */
export function getPhysicalChordCharacter(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  const { code, shiftKey } = event;
  const letter = /^Key([ABCDEFGHIJLMNOSTUW])$/.exec(code)?.[1];
  if (letter && !(shiftKey && (letter === 'H' || letter === 'W'))) {
    return shiftKey !== event.getModifierState('CapsLock') ? letter : letter.toLowerCase();
  }

  const punctuation = chordPunctuation[code];
  if (punctuation) return punctuation[shiftKey ? 1 : 0] || null;
  return /^(?:Digit|Numpad)([0-9])$/.exec(code)?.[1] && !shiftKey ? code.slice(-1) : null;
}
