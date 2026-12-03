import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import KeyboardShortcutsDialog from './KeyboardShortcutsDialog';

describe('KeyboardShortcutsDialog', () => {
  it('keeps Tab focus in help and restores the opener after dismissal', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return <><button onClick={() => setOpen(true)}>Open help</button><button>Background action</button>
        {open && <KeyboardShortcutsDialog language="en" onClose={() => setOpen(false)} />}</>;
    }
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open help' });
    await user.click(opener);
    const close = screen.getByRole('button', { name: 'Close shortcuts' });
    expect(close).toHaveFocus();
    await user.tab(); expect(screen.getByRole('searchbox')).toHaveFocus();
    await user.tab({ shift: true }); expect(close).toHaveFocus();
    await user.tab({ shift: true }); expect(screen.getByRole('region', {name:'Shortcut list'})).toHaveFocus();
    await user.tab(); expect(close).toHaveFocus();
    screen.getByRole('button', { name: 'Background action' }).focus();
    expect(close).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(opener).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('shows grouped shortcut help in Chinese', () => {
    render(<KeyboardShortcutsDialog language="zh" onClose={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: '快捷鍵' })).toBeInTheDocument();
    expect(screen.getByRole('heading', {name:'全站'})).toBeInTheDocument();
    expect(screen.getAllByText('預覽快捷編輯')[0]).toBeInTheDocument();
    expect(screen.getByText('開啟快捷鍵清單')).toBeInTheDocument();
    expect(screen.getAllByText('?')[0]).toBeInTheDocument();
  });

  it('searches across categories by action and key, and clears search on category selection', () => {
    render(<KeyboardShortcutsDialog language="zh" onClose={vi.fn()}/>);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, {target:{value:'試聽'}});
    expect(screen.getByText('開始或停止目前範圍的和弦試聽')).toBeInTheDocument();
    fireEvent.change(search, {target:{value:'Ctrl+S'}});
    expect(screen.getByText('儲存歌庫')).toBeInTheDocument();
    expect(screen.queryByText('重做')).toBeNull();
    fireEvent.change(search, {target:{value:'Alt+R'}});
    expect(screen.getByText(/快速切換和弦/)).toBeInTheDocument();
    fireEvent.change(search, {target:{value:'Alt+Shift+R'}});
    expect(screen.getByText('選擇休止符與整小節符號')).toBeInTheDocument();
    expect(screen.queryByText(/快速切換和弦/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name:'演出模式'}));
    expect(search).toHaveValue('');
    expect(screen.getByText('下一頁')).toBeInTheDocument();
  });

  it('closes with Escape or the close button', () => {
    const onClose = vi.fn();
    render(<KeyboardShortcutsDialog language="en" onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Close shortcuts' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('finds the symbol and articulation actions by their exact key combinations', () => {
    render(<KeyboardShortcutsDialog language="zh" onClose={vi.fn()} />);
    const search = screen.getByRole('searchbox');

    fireEvent.change(search, { target: { value: 'Alt+Shift+F' } });
    expect(screen.getByText(/補滿延拍斜線/)).toBeInTheDocument();
    fireEvent.change(search, { target: { value: '⌥⇧,' } });
    expect(screen.getByText(/提前 ¼ 拍/)).toBeInTheDocument();
    expect(screen.queryByText(/補滿延拍斜線/)).toBeNull();
  });

  it('finds direct rest shortcuts and the adjacent-key duration adjustment', () => {
    render(<KeyboardShortcutsDialog language="zh" onClose={vi.fn()} />);
    const search = screen.getByRole('searchbox');
    const list = screen.getByRole('region', { name: '快捷鍵列表' });

    for (const [key, name] of [['Q', '四分休止'], ['H', '二分休止'], ['W', '全休止']]) {
      fireEvent.change(search, { target: { value: `Shift+${key}` } });
      expect(list).toHaveTextContent(name);
    }

    fireEvent.change(search, { target: { value: '=' } });
    expect(list).toHaveTextContent('調整選取的和弦休止符時值');
  });
});
