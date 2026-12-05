import React from 'react';

type CreditNameInputProps = {
  name: 'version' | 'translator';
  value: string;
  suggestions?: string[];
  onCommit?: (value: string) => void;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'className' | 'aria-label' | 'placeholder'> & {
  'data-wysiwyg-autofocus'?: boolean;
};

// Pointer dismissal and sheet gestures can unmount the editor before the browser blurs it.
export function commitFocusedCreditName(panel: HTMLElement | null) {
  panel?.querySelector<HTMLInputElement>('input[data-commit-credit-on-blur]:focus')?.blur();
}

export default function CreditNameInput({ name, value, suggestions, onCommit, ...props }: CreditNameInputProps) {
  const listId = React.useId();
  const [draft, setDraft] = React.useState<string | null>(null);
  const [composing, setComposing] = React.useState(false);
  const text = draft ?? value;
  const query = text.trim().toLowerCase();
  const options = React.useMemo(() => {
    const matches: string[] = [];
    for (const candidate of suggestions ?? []) {
      const normalized = candidate.trim().toLowerCase();
      if (normalized !== query && normalized.includes(query)) matches.push(candidate);
      if (matches.length === 12) break;
    }
    return matches;
  }, [query, suggestions]);

  return <>
    <input {...props} name={name} type="text" autoComplete="off" value={text}
      data-commit-credit-on-blur={onCommit ? true : undefined}
      list={!composing && options.length ? listId : undefined}
      onChange={event => setDraft(event.currentTarget.value)}
      onCompositionStart={() => setComposing(true)}
      onCompositionEnd={() => setComposing(false)}
      onKeyDown={event => {
        if (composing || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
          event.stopPropagation();
          return;
        }
        if (onCommit) {
          event.stopPropagation();
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }
      }}
      onBlur={event => {
        setComposing(false);
        if (onCommit) {
          if (draft !== null && text.trim() !== value.trim()) onCommit(event.currentTarget.value.trim());
          setDraft(null);
        }
      }}
    />
    {!composing && options.length > 0 && <datalist id={listId}>
      {options.map(option => <option key={option} value={option} />)}
    </datalist>}
  </>;
}
