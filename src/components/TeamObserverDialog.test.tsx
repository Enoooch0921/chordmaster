import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, it, vi } from 'vitest';
import type { TeamObserverSnapshot } from '../types';
import TeamObserverDialog from './TeamObserverDialog';

const snapshot: TeamObserverSnapshot = {
  access: 'management',
  members: [{id:'opaque-member', name:'小林',role:'viewer'}, {id:'opaque-owner', name:'',role:'owner'}],
  projects: [{id:'project',name:'主日敬拜',archived:false,members:[{id:'singer',name:'詩班同工',role:'manager',source:'project'}]}],
  setlists: [{id:'setlist',name:'晨間聚會',projectId:'project',archived:true,members:[
    {id:'singer',name:'詩班同工',role:'manager',source:'project'},
    {id:'bass',name:'樂手同工',role:'manager',source:'setlist'},
  ]}],
  invites: [{id:'opaque-invite',name:'新同工',role:'viewer',status:'pending'}],
};

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {configurable:true,value:function(this: HTMLDialogElement){this.setAttribute('open','');}});
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {configurable:true,value:function(this: HTMLDialogElement){this.removeAttribute('open');}});
});

const props = {language:'zh' as const,teamName:'敬拜團',loading:false,error:null,onClose:vi.fn(),onRetry:vi.fn()};

it('shows only approved names and team roles in basic access, even when management fields are present', async () => {
  const user = userEvent.setup();
  render(<TeamObserverDialog {...props} snapshot={{...snapshot,access:'basic'}}/>);
  const dialog = screen.getByRole('dialog',{name:'團隊唯讀檢視'});
  expect(within(dialog).getByText('小林')).toBeVisible();
  expect(within(dialog).getByText('姓名未公開')).toBeVisible();
  expect(dialog).not.toHaveTextContent('opaque-owner');
  expect(within(dialog).queryByRole('navigation')).toBeNull();
  expect(dialog).not.toHaveTextContent(/主日敬拜|晨間聚會|新同工/);
  await user.type(within(dialog).getByRole('searchbox',{name:'搜尋成員'}),'擁有者');
  expect(within(dialog).getByText('姓名未公開')).toBeVisible();
  expect(within(dialog).queryByText('小林')).toBeNull();
});

it('exposes only read-only views of effective permissions and pending invitations when authorized',async () => {
  const user = userEvent.setup();
  render(<TeamObserverDialog {...props} snapshot={snapshot}/>);
  expect(screen.getByText('團隊擁有者與總管理員可管理全部專案及歌單。')).toBeVisible();
  await user.click(screen.getByRole('button',{name:'專案'}));
  await user.click(screen.getByText('主日敬拜'));
  expect(screen.getByText('專案管理員')).toBeVisible();
  await user.click(screen.getByRole('button',{name:'歌單'}));
  await user.type(screen.getByRole('searchbox',{name:'搜尋歌單'}),'詩班');
  expect(screen.getByText('已封存')).toBeVisible();
  await user.click(screen.getByText('晨間聚會'));
  expect(screen.getByText('專案管理員 · 專案繼承')).toBeVisible();
  expect(screen.getByText('歌單管理員')).toBeVisible();
  await user.click(screen.getByRole('button',{name:'邀請'}));
  expect(screen.getByText('一般成員 · 待接受')).toBeVisible();
  expect(screen.getByText('新同工')).toBeVisible();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByRole('dialog')).not.toHaveTextContent('opaque-invite');
  expect(screen.queryByRole('button',{name:/複製|撤銷|新增|編輯|刪除/})).toBeNull();
});

it('removes detail immediately on downgrade or failed refresh and supports retry and close', async () => {
  const user = userEvent.setup();
  const {rerender} = render(<TeamObserverDialog {...props} snapshot={snapshot}/>);
  await user.click(screen.getByRole('button',{name:'邀請'}));
  rerender(<TeamObserverDialog {...props} snapshot={{...snapshot,access:'basic'}}/>);
  expect(screen.queryByText('新同工')).toBeNull();
  expect(screen.queryByRole('button',{name:'邀請'})).toBeNull();
  expect(screen.getByText('小林')).toBeVisible();
  rerender(<TeamObserverDialog {...props} snapshot={snapshot} loading/>);
  expect(screen.queryByText('小林')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('讀取中');
  rerender(<TeamObserverDialog {...props} snapshot={snapshot} error="無法載入名單"/>);
  expect(screen.getByRole('alert')).toHaveTextContent('無法載入名單');
  expect(screen.queryByText('新同工')).toBeNull();
  await user.click(screen.getByRole('button',{name:'重新讀取'}));
  expect(props.onRetry).toHaveBeenCalledOnce();
  fireEvent(screen.getByRole('dialog'),new Event('cancel',{cancelable:true}));
  expect(props.onClose).toHaveBeenCalledOnce();
});
