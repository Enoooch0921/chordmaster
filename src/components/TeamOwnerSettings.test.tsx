import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import TeamOwnerSettings from './TeamOwnerSettings';

function setup(blockers: string[] = []) {
  const actions = {
    rename: vi.fn().mockResolvedValue(undefined), transfer: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined), revokeAccess: vi.fn().mockResolvedValue(undefined),
    previewDeletion: vi.fn().mockResolvedValue({name: '主日團隊', ownerUserId: 'owner', revision: 'first', songCount: 3, projectCount: 2, setlistCount: 5, memberCount: 2, blockers}),
    loadAccess: vi.fn().mockResolvedValue([{userId: 'tester', name: '測試同工', canRead: true}]), onBusyChange: vi.fn(),
  };
  render(<TeamOwnerSettings {...actions} teamName="主日團隊" language="zh" members={[
    {userId:'other',name:'一般同工',email:'',joinedAt:'',role:'viewer'}, {userId:'admin',name:'管理同工',email:'',joinedAt:'',role:'admin'}
  ]}/>);
  return {user: userEvent.setup(), ...actions};
}

it('renames the team using the name that was loaded', async () => {
  const {user, rename} = setup();
  await user.click(screen.getByRole('button', {name:'更改團隊名稱'}));
  const field = screen.getByRole('textbox', {name:'團隊名稱'});
  await user.clear(field);
  await user.type(field, '  新團名  ');
  await user.click(screen.getByRole('button', {name:'儲存名稱'}));
  expect(rename).toHaveBeenCalledWith('主日團隊','新團名');
  expect(await screen.findByRole('status')).toHaveTextContent('已更新團隊名稱');
});

it('shows the successor and requires a separate confirmation', async () => {
  const {user, transfer} = setup();
  await user.click(screen.getByRole('button',{name:'轉讓團隊所有權'}));
  expect(screen.queryByRole('option',{name:'一般同工'})).toBeNull();
  await user.selectOptions(screen.getByLabelText('新的擁有者'),'admin');
  await user.click(screen.getByRole('button',{name:'檢查交接資料'}));
  expect(screen.getByRole('status')).toHaveTextContent('管理同工');
  expect(transfer).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button',{name:'確認轉讓所有權'}));
  expect(transfer).toHaveBeenCalledExactlyOnceWith('admin');
});

it('requires an exact team name and refreshes the preview after a stale revision', async () => {
  const {user, remove, previewDeletion} = setup();
  remove.mockRejectedValueOnce({code:'40001'});
  await user.click(screen.getByRole('button',{name:'刪除團隊'}));
  expect(await screen.findByText(/3 首歌曲、2 個專案和 5 份歌單/)).toBeVisible();
  const field = screen.getByRole('textbox');
  await user.type(field,'主日');
  expect(screen.getByRole('button',{name:'確認刪除團隊'})).toBeDisabled();
  await user.type(field,'團隊');
  await user.click(screen.getByRole('button',{name:'確認刪除團隊'}));
  expect(remove).toHaveBeenCalledWith('主日團隊','first');
  expect(await screen.findByRole('alert')).toHaveTextContent('團隊資料剛有變動');
  await user.click(screen.getByRole('button',{name:'重新讀取'}));
  expect(previewDeletion).toHaveBeenCalledTimes(2);
  expect(await screen.findByRole('textbox')).toHaveValue('');
});

it('explains linked data and withholds confirmation if deletion is blocked', async () => {
  const {user, remove} = setup(['external_setlist']);
  await user.click(screen.getByRole('button',{name:'刪除團隊'}));
  expect(await screen.findByText(/其他曲庫的歌單仍引用/)).toBeVisible();
  expect(screen.queryByRole('button',{name:'確認刪除團隊'})).toBeNull();
  expect(remove).not.toHaveBeenCalled();
});

it('lets the owner inspect and revoke special read access after confirmation', async () => {
  const {user, revokeAccess} = setup();
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  expect(await screen.findByText('測試同工')).toBeVisible();
  await user.click(screen.getByRole('button',{name:'撤銷讀取權'}));
  expect(revokeAccess).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button',{name:'確認撤銷'}));
  expect(revokeAccess).toHaveBeenCalledExactlyOnceWith('tester');
  expect(await screen.findByText('已撤銷')).toBeVisible();
});
