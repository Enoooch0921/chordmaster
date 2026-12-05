import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import TeamOwnerSettings from './TeamOwnerSettings';

function setup(blockers: string[] = [], management = false) {
  const actions = {
    rename: vi.fn().mockResolvedValue(undefined), transfer: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined), revokeAccess: vi.fn().mockResolvedValue(undefined),
    previewDeletion: vi.fn().mockResolvedValue({name: '主日團隊', ownerUserId: 'owner', revision: 'first', songCount: 3, projectCount: 2, setlistCount: 5, memberCount: 2, blockers}),
    loadAccess: vi.fn().mockResolvedValue([{userId: 'tester', name: '測試同工', canRead: true, canViewManagementDirectory: management, hiddenInDirectory:false, canSetDirectoryPrivacy:false, grantedAt:'2026-12-05T00:00:00Z'}]),
    promoteTester: vi.fn().mockResolvedValue(undefined),
    setAdminDirectoryPrivacy: vi.fn().mockResolvedValue(undefined),
    setObserverVisibility: vi.fn().mockResolvedValue(undefined), onBusyChange: vi.fn(),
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
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it.each([false, true])('confirms changing an active directory grant (currently %s) with its designation version', async granted => {
  const {user, setObserverVisibility, revokeAccess} = setup([], granted);
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  const checkbox = await screen.findByRole('checkbox',{name:'允許測試同工查看管理資料'});
  expect((checkbox as HTMLInputElement).checked).toBe(granted);
  await user.click(checkbox);
  expect(screen.getByRole('status')).toHaveTextContent('測試同工');
  expect(setObserverVisibility).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button',{name:'取消'}));
  expect((checkbox as HTMLInputElement).checked).toBe(granted);
  await user.click(checkbox);
  await user.click(screen.getByRole('button',{name:granted ? '確認收回管理資料' : '確認開放管理資料'}));
  expect(setObserverVisibility).toHaveBeenCalledExactlyOnceWith('tester',!granted,'2026-12-05T00:00:00Z');
  expect((checkbox as HTMLInputElement).checked).toBe(!granted);
  expect(revokeAccess).not.toHaveBeenCalled();
});


it('confirms a named administrator appointment, refreshes access records, and blocks duplicate submissions', async () => {
  const {user, promoteTester, loadAccess, revokeAccess, setObserverVisibility, onBusyChange} = setup();
  let finish: (() => void) | undefined;
  promoteTester.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  const appoint = await screen.findByRole('button',{name:'任命為總管理員'});
  await user.click(appoint);
  expect(screen.getByRole('status')).toHaveTextContent('只有團隊擁有者可以刪除團隊或轉讓所有權');
  expect(screen.getByRole('status')).toHaveTextContent('測試同工');
  expect(screen.getByRole('button',{name:'取消'})).toHaveFocus();
  await user.click(screen.getByRole('button',{name:'取消'}));
  expect(appoint).toHaveFocus();
  expect(promoteTester).not.toHaveBeenCalled();
  await user.click(appoint);
  await user.click(screen.getByRole('button',{name:'確認任命總管理員'}));
  expect(screen.getByRole('button',{name:'確認任命總管理員'})).toBeDisabled();
  expect(onBusyChange).toHaveBeenLastCalledWith(true);
  expect(promoteTester).toHaveBeenCalledExactlyOnceWith('tester','2026-12-05T00:00:00Z');
  loadAccess.mockResolvedValueOnce([{userId:'tester',name:'測試同工',canRead:false,canViewManagementDirectory:false,revokedAt:'2026-12-05T01:00:00Z'}]);
  finish!();
  expect(await screen.findByText('測試身分已結束 · 現任總管理員')).toBeVisible();
  await waitFor(() => expect(screen.getByText('已任命「測試同工」為總管理員。')).toHaveFocus());
  expect(loadAccess).toHaveBeenCalledTimes(2);
  expect(onBusyChange).toHaveBeenLastCalledWith(false);
  expect(revokeAccess).not.toHaveBeenCalled();
  expect(setObserverVisibility).not.toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:'任命為總管理員'})).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('reloads an outdated designation before allowing a new confirmation', async () => {
  const {user, promoteTester, loadAccess} = setup();
  promoteTester.mockRejectedValueOnce({code:'40001'});
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  await user.click(await screen.findByRole('button',{name:'任命為總管理員'}));
  await user.click(screen.getByRole('button',{name:'確認任命總管理員'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('請重新讀取最新紀錄');
  expect(screen.queryByRole('button',{name:'確認任命總管理員'})).toBeNull();
  loadAccess.mockResolvedValueOnce([{userId:'tester',name:'測試同工',canRead:false}]);
  await user.click(screen.getByRole('button',{name:'重新讀取'}));
  expect(await screen.findByText('已撤銷')).toBeVisible();
  expect(screen.queryByRole('button',{name:'任命為總管理員'})).toBeNull();
  expect(promoteTester).toHaveBeenCalledTimes(1);
});

it('keeps a successful appointment distinct from a failed record refresh',async () => {
  const {user, loadAccess, promoteTester}=setup();
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  await user.click(await screen.findByRole('button',{name:'任命為總管理員'}));
  loadAccess.mockRejectedValueOnce(new TypeError('offline'));
  await user.click(screen.getByRole('button',{name:'確認任命總管理員'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('任命已完成');
  expect(screen.getByText('已任命「測試同工」為總管理員。')).toBeVisible();
  expect(promoteTester).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button',{name:'確認任命總管理員'})).toBeNull();
});


it('shows the current administrator role on a reopened access record without offering tester actions', async () => {
  const {user, loadAccess} = setup();
  loadAccess.mockResolvedValueOnce([{userId:'admin',name:'管理同工',canRead:false,revokedAt:'2026-12-05T01:00:00Z'}]);
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  expect(await screen.findByText('測試身分已結束 · 現任總管理員')).toBeVisible();
  expect(screen.queryByText(/正式團隊唯讀/)).toBeNull();
  expect(screen.queryByRole('button',{name:'任命為總管理員'})).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('submits a private appointment as one operation only after the owner confirms', async () => {
  const {user, promoteTester, setAdminDirectoryPrivacy, loadAccess} = setup();
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  const appoint = await screen.findByRole('button',{name:'任命為總管理員'});
  await user.click(appoint);
  const option = () => screen.getByRole('checkbox',{name:'在其他成員的團隊名單中隱藏'});
  expect(option()).not.toBeChecked();
  await user.click(option());
  expect(option()).toHaveAccessibleDescription(/擁有者仍可查看及移除.*操作紀錄/);
  expect(promoteTester).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button',{name:'取消'}));
  await user.click(appoint);
  expect(option()).not.toBeChecked();
  await user.click(option());
  loadAccess.mockResolvedValueOnce([{userId:'tester',name:'測試同工',canRead:false,hiddenInDirectory:true,canSetDirectoryPrivacy:true,grantedAt:'2026-12-05T00:00:00Z'}]);
  await user.click(screen.getByRole('button',{name:'確認任命總管理員'}));
  expect(promoteTester).toHaveBeenCalledExactlyOnceWith('tester','2026-12-05T00:00:00Z',true);
  expect(setAdminDirectoryPrivacy).not.toHaveBeenCalled();
  expect(await screen.findByText('測試身分已結束 · 現任總管理員')).toBeVisible();
  expect(option()).toBeChecked();
});

it.each([false,true])('confirms directory visibility for an appointed administrator (initially hidden: %s)', async hidden => {
  const {user, loadAccess, setAdminDirectoryPrivacy, promoteTester, revokeAccess, setObserverVisibility} = setup();
  loadAccess.mockResolvedValueOnce([{userId:'admin',name:'管理同工',canRead:false,hiddenInDirectory:hidden,canSetDirectoryPrivacy:true,grantedAt:'original-grant'}]);
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  const option = await screen.findByRole('checkbox',{name:'在其他成員的團隊名單中隱藏'});
  expect((option as HTMLInputElement).checked).toBe(hidden);
  await user.click(option);
  const confirm = () => screen.getByRole('button',{name:hidden ? '確認恢復顯示' : '確認隱藏身分'});
  expect(screen.getByRole('status')).toHaveTextContent('管理同工');
  expect(screen.getByText(/此人保有總管理員權限/)).toBeVisible();
  await user.click(screen.getByRole('button',{name:'取消'}));
  expect(option).toHaveFocus();
  expect(setAdminDirectoryPrivacy).not.toHaveBeenCalled();
  await user.click(option);
  await user.click(confirm());
  expect(setAdminDirectoryPrivacy).toHaveBeenCalledExactlyOnceWith('admin',!hidden,'original-grant');
  expect((option as HTMLInputElement).checked).toBe(!hidden);
  expect(option).toHaveFocus();
  expect(screen.getByText('測試身分已結束 · 現任總管理員')).toBeVisible();
  expect(revokeAccess).not.toHaveBeenCalled();
  expect(promoteTester).not.toHaveBeenCalled();
  expect(setObserverVisibility).not.toHaveBeenCalled();
});

it('invalidates a stale privacy change and requires reloading the owner record', async () => {
  const {user, loadAccess, setAdminDirectoryPrivacy} = setup();
  const row={userId:'admin',name:'管理同工',canRead:false,hiddenInDirectory:true,canSetDirectoryPrivacy:true,grantedAt:'old-grant'};
  loadAccess.mockResolvedValueOnce([row]);
  setAdminDirectoryPrivacy.mockRejectedValueOnce({code:'40001'});
  await user.click(screen.getByRole('button',{name:'特殊存取紀錄'}));
  await user.click(await screen.findByRole('checkbox',{name:'在其他成員的團隊名單中隱藏'}));
  await user.click(screen.getByRole('button',{name:'確認恢復顯示'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('存取紀錄已變更');
  loadAccess.mockResolvedValueOnce([{...row,canSetDirectoryPrivacy:false}]);
  await user.click(screen.getByRole('button',{name:'重新讀取'}));
  expect(await screen.findByText('測試身分已結束 · 現任總管理員')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(setAdminDirectoryPrivacy).toHaveBeenCalledTimes(1);
});
