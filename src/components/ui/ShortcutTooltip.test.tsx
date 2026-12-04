import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WORKSPACE_SHORTCUTS } from '../../constants/keyboardShortcuts';
import ShortcutTooltip from './ShortcutTooltip';

function hover(element: HTMLElement, direction: 'pointerOver' | 'pointerOut', pointerType = 'mouse') {
  const event = createEvent[direction](element, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(element, event);
}

const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

function ShortcutExample({ keys = WORKSPACE_SHORTCUTS.save, label = '儲存' }: { keys?: string | null; label?: string }) {
  return <><button aria-keyshortcuts={keys ?? undefined} aria-describedby="save-context" aria-label={label}>功能</button>
    <span id="save-context">歌曲庫</span><ShortcutTooltip language="zh"/></>;
}

beforeEach(() => {
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(960);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(720);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(120, 200, 44, 44));
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
});

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('shortcut tooltip', () => {
  it('waits for a mouse hover, ignores touch and restores existing descriptions after dismissal', () => {
    vi.useFakeTimers();
    render(<ShortcutExample/>);
    const button = screen.getByRole('button', { name: '儲存' });
    hover(button, 'pointerOver', 'touch');
    wait(500);
    expect(screen.queryByRole('tooltip')).toBeNull();
    hover(button, 'pointerOver');
    wait(120);
    hover(button, 'pointerOut');
    wait(500);
    expect(screen.queryByRole('tooltip')).toBeNull();

    hover(button, 'pointerOver');
    wait(500);
    const tooltip = screen.getByRole('tooltip');
    expect(within(tooltip).getByText('⌘')).toBeVisible();
    expect(within(tooltip).queryByText('⌃')).toBeNull();
    expect(button.getAttribute('aria-describedby')?.split(' ')).toEqual(['save-context', tooltip.id]);
    hover(button, 'pointerOut');
    hover(tooltip, 'pointerOver');
    wait(300);
    expect(tooltip).toBeVisible();
    fireEvent.keyDown(button, {key: 'Escape'});
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(button).toHaveAttribute('aria-describedby', 'save-context');
  });

  it('shows when focused by keyboard and updates the label and key after remapping', async () => {
    const user = userEvent.setup();
    const view = render(<ShortcutExample keys="S" label="播放"/>);
    const button = screen.getByRole('button', { name: '播放' });
    await user.tab();
    expect(button).toHaveFocus();
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-source', 'keyboard');

    await act(async () => { view.rerender(<ShortcutExample keys="P" label="停止"/>); });
    const popup = screen.getByRole('tooltip');
    expect(within(popup).getByText('停止')).toBeVisible();
    expect(within(popup).getByText('P')).toBeVisible();
    expect(within(popup).queryByText('S')).toBeNull();
    await act(async () => { view.rerender(<ShortcutExample keys={null} label="停止"/>); });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(button).toHaveAttribute('aria-describedby', 'save-context');
  });

  it('shows literal chord text as input and keeps articulation symbols intact', () => {
    vi.useFakeTimers();
    render(<><button data-shortcut-input="F#m7/A^">小七</button><ShortcutTooltip language="zh"/></>);
    const button = screen.getByRole('button', { name: '小七' });
    hover(button, 'pointerOver');
    wait(500);
    const tooltip = screen.getByRole('tooltip');
    expect(within(tooltip).getByText('輸入')).toBeVisible();
    expect(tooltip.querySelector('kbd')).toHaveTextContent('F#m7/A^');
    expect(button).not.toHaveAttribute('aria-keyshortcuts');
  });

  it.each([
    ['/ Alt+/', '/', ['/']],
    ['Shift+Q R Shift+J', '0', ['R']],
    ['J Q 4', undefined, ['J']],
    ['Alt+Shift+F', undefined, ['⌥', '⇧', 'F']],
  ])('shows one concise shortcut for %s', (shortcuts, input, shownKeys) => {
    vi.useFakeTimers();
    render(<>
      <button aria-keyshortcuts={shortcuts} data-shortcut-input={input}>功能</button>
      <ShortcutTooltip language="zh"/>
    </>);
    const button = screen.getByRole('button', { name: '功能' });
    hover(button, 'pointerOver');
    wait(500);

    const tooltip = screen.getByRole('tooltip');
    expect(Array.from(tooltip.querySelectorAll('kbd'), key => key.textContent)).toEqual(shownKeys);
    expect(within(tooltip).queryByText('輸入')).toBeNull();
    expect(button).toHaveAttribute('aria-keyshortcuts', shortcuts);
  });

  it('selects Ctrl instead of Command on Windows even when Command is listed first', () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
    render(<ShortcutExample keys="Meta+S Control+S"/>);
    hover(screen.getByRole('button', { name: '儲存' }), 'pointerOver');
    wait(500);

    expect(Array.from(screen.getByRole('tooltip').querySelectorAll('kbd'), key => key.textContent)).toEqual(['Ctrl', 'S']);
  });

  it('shows a documented shortcut on a disabled control with its availability message', () => {
    vi.useFakeTimers();
    render(<>
      <button disabled data-shortcut-hint="Alt+." data-shortcut-details
        aria-description="先選取正拍上的和弦。">拖拍</button>
      <ShortcutTooltip language="zh"/>
    </>);
    const button = screen.getByRole('button', { name: '拖拍' });
    hover(button, 'pointerOver');
    wait(500);
    const tooltip = screen.getByRole('tooltip');
    expect(Array.from(tooltip.querySelectorAll('kbd'), key => key.textContent)).toEqual(['⌥', '.']);
    expect(within(tooltip).getByText('先選取正拍上的和弦。')).toBeVisible();
    expect(button).not.toHaveAttribute('aria-keyshortcuts');
  });

  it('shows opted-in symbol descriptions next to the shortcut on hover', () => {
    vi.useFakeTimers();
    render(<>
      <button aria-keyshortcuts="Alt+Shift+F" aria-description="只補目前拍後的空白拍。" data-shortcut-details>補滿延拍斜線</button>
      <ShortcutTooltip language="zh"/>
    </>);
    hover(screen.getByRole('button', { name: '補滿延拍斜線' }), 'pointerOver');
    wait(500);

    const tooltip = screen.getByRole('tooltip');
    expect(within(tooltip).getByText('⌥')).toBeVisible();
    expect(within(tooltip).getByText('只補目前拍後的空白拍。')).not.toHaveClass('sr-only');
  });

  it('explains a symbol with no assigned shortcut when focused by keyboard', async () => {
    const user = userEvent.setup();
    render(<>
      <button aria-description="標示這段不演奏和弦。" data-shortcut-details>N.C.</button>
      <ShortcutTooltip language="zh"/>
    </>);
    const button = screen.getByRole('button', { name: 'N.C.' });
    const matches = button.matches.bind(button);
    // Keep the browser's keyboard focus styling deterministic after pointer tests in JSDOM.
    vi.spyOn(button, 'matches').mockImplementation(selector =>
      selector === ':focus-visible' ? document.activeElement === button : matches(selector));
    await user.tab();

    expect(button).toHaveFocus();
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveAttribute('data-source', 'keyboard');
    expect(within(tooltip).getByText('標示這段不演奏和弦。')).not.toHaveClass('sr-only');
    expect(tooltip.querySelector('kbd')).toBeNull();
  });
});
