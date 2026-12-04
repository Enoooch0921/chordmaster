import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNotification } from '../types';
import { getUiCopy } from '../constants/i18n';
import { NotificationBell } from './NotificationBell';

const labels = {
  title: '通知',
  close: '關閉通知',
  empty: '沒有通知',
  markAllRead: '全部已讀',
  open: '開啟',
  sharedSetlist: '分享歌單給你',
  sharedProject: '分享專案給你',
  promoted: getUiCopy('zh').notificationPromoted,
  demoted: getUiCopy('zh').notificationDemoted,
  removedSetlist: getUiCopy('zh').notificationRemovedSetlist,
  removedProject: getUiCopy('zh').notificationRemovedProject,
  teamInvite: '邀請你加入團隊',
  reviewInvite: '確認邀請'
};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 20, 36, 36));
});

describe('NotificationBell', () => {
  it('escapes sidebar clipping and can be dismissed with the keyboard', async () => {
    const { container } = render(<NotificationBell notifications={[]} labels={labels} onOpen={vi.fn()} onMarkAllRead={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: '通知' });
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: '通知' });
    expect(container).not.toContainElement(dialog);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(dialog).toHaveFocus());
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('restores focus when closed before the first positioning frame', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    render(<NotificationBell notifications={[]} labels={labels} onOpen={vi.fn()} onMarkAllRead={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: '通知' });
    fireEvent.click(trigger);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('shows team invitations and opens the confirmation flow', async () => {
    const onOpen = vi.fn();
    const notification: AppNotification = {
      id: 'notification-1',
      type: 'team_invite',
      resourceType: 'team',
      resourceId: 'invite-1',
      resourceName: '主日敬拜團',
      actorName: '小美',
      actorEmail: 'mei@example.com',
      createdAt: '2026-08-29T00:00:00Z',
      readAt: null
    };

    render(
      <NotificationBell
        notifications={[notification]}
        labels={labels}
        onOpen={onOpen}
        onMarkAllRead={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '通知' }));
    expect(screen.getByText('邀請你加入團隊')).toBeInTheDocument();
    expect(screen.getByText('主日敬拜團')).toBeInTheDocument();
    expect(screen.getByText('確認邀請')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /小美/ }));
    expect(onOpen).toHaveBeenCalledWith(notification);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['member_promoted', 'setlist', '將你設為歌單管理員'],
    ['member_promoted', 'project', '將你設為專案管理員'],
    ['member_demoted', 'setlist', '將你的歌單直接分享權限改為唯讀'],
    ['member_demoted', 'project', '將你的專案分享權限改為唯讀'],
    ['access_removed', 'setlist', '已移除你的歌單分享權限'],
    ['access_removed', 'project', '已移除你的專案分享權限'],
    ['member_promoted', 'team', '已調整你的角色']
  ] as const)('identifies the grant for %s on %s', (type, resourceType, text) => {
    const notification: AppNotification = {
      id: 'n', type, resourceType, resourceId: 'r', resourceName: '主日',
      actorName: '小美', actorEmail: '', createdAt: '2026-12-04T00:00:00Z', readAt: null
    };
    render(<NotificationBell notifications={[notification]} labels={labels} onOpen={vi.fn()} onMarkAllRead={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '通知' }));
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
