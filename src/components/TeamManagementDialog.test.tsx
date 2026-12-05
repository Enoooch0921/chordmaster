import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('./useAnchoredPortalPanel',()=>({useAnchoredPortalPanel:()=>({panelStyle:{position:'fixed',top:0,left:0},placement:'bottom',isPositioned:true,transformOrigin:'top right'})}));
import TeamManagementDialog from './TeamManagementDialog';
import type { ComponentProps } from 'react';

const invite = { id: 'invite-1', email: 'a-long-invitee-address@example.com', role: 'editor' as const, token: 'token-1', invitedBy: 'owner', invitedAt: '', expiresAt: null, acceptedAt: null, revokedAt: null };
const makeProps = (): ComponentProps<typeof TeamManagementDialog> => ({
  language: 'zh', teamName: 'TopChurchWorship', currentUserRole: 'owner', loading: false, error: null,
  snapshot: { members: [
    { userId: 'owner', name: 'Enoch', email: 'owner@example.com', role: 'owner', joinedAt: '' },
    { userId: 'member', name: 'Joseph', email: 'member@example.com', role: 'viewer', joinedAt: '' },
  ], invites: [invite] },
  inviteEmail: '', inviteRole: 'viewer', inviteShareUrl: null,
  creatingInvite: false, updatingUserId: null,
  onClose: vi.fn(), onRetry: vi.fn(), onEmailChange: vi.fn(), onRoleChange: vi.fn(),
  onCreateInvite: vi.fn().mockResolvedValue(undefined), onCopyUrl: vi.fn().mockResolvedValue(true),
  onCopyInvite: vi.fn().mockResolvedValue(true), onRevokeInvite: vi.fn().mockResolvedValue(undefined),
  onUpdateRole: vi.fn().mockResolvedValue(undefined), onRemoveMember: vi.fn().mockResolvedValue(undefined),
});

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute('open'); } });
});

describe('TeamManagementDialog', () => {
  it('opens outside the sidebar, restores scrolling on close, and preserves member actions', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const { container, unmount } = render(<TeamManagementDialog {...props} />);
    const dialog = screen.getByRole('dialog', { name: 'TopChurchWorship' });
    expect(dialog.parentElement).toBe(document.body);
    expect(container).not.toContainElement(dialog);
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.queryByLabelText('調整 Enoch 的權限')).not.toBeInTheDocument();
    expect(screen.getByLabelText('調整 Joseph 的權限')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '套用 Joseph 的權限' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('調整 Joseph 的權限'), 'editor');
    expect(props.onUpdateRole).toHaveBeenCalledWith('member', 'editor');
    await user.click(screen.getByRole('button', { name: '移除 Joseph' }));
    expect(props.onRemoveMember).toHaveBeenCalledWith('member');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(props.onClose).toHaveBeenCalledOnce();
    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('searches members and pending invitations and filters roles without changing permissions', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    render(<TeamManagementDialog {...props} />);
    const filter = screen.getByRole('combobox', { name: '權限篩選' });
    expect(within(filter).getByRole('option', { name: '一般成員 (1)' })).toBeInTheDocument();
    await user.selectOptions(filter, 'viewer');
    expect(screen.getByText('Joseph')).toBeInTheDocument();
    expect(screen.queryByText('Enoch')).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: '搜尋成員或邀請' }), 'ENOOOCH');
    expect(screen.getByText('沒有符合的成員或邀請')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '清除篩選' }));
    await user.type(screen.getByRole('textbox', { name: '搜尋成員或邀請' }), 'MEMBER@');
    expect(screen.getByText('Joseph')).toBeInTheDocument();
    expect(screen.queryByText('Enoch')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '清除搜尋' }));
    await user.selectOptions(filter, 'owner');
    await user.click(screen.getByRole('button', { name: /待接受\s*1/ }));
    expect(filter).toHaveValue('all');
    await user.type(screen.getByRole('textbox', { name: '搜尋成員或邀請' }), 'LONG-INVITEE');
    expect(screen.getByText(invite.email)).toBeInTheDocument();
    expect(props.onUpdateRole).not.toHaveBeenCalled();
  });

  it('lets owners change roles directly but never invites an admin directly', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    render(<TeamManagementDialog {...props} />);
    await user.selectOptions(screen.getByLabelText('調整 Joseph 的權限'), 'admin');
    expect(props.onUpdateRole).toHaveBeenCalledWith('member', 'admin');
    await user.click(screen.getByRole('button', { name: '邀請' }));
    expect(screen.getByRole('combobox', { name: '成員權限' })).toHaveValue('viewer');
    expect(within(screen.getByRole('combobox', { name: '成員權限' })).queryByRole('option', { name: '總管理員' })).not.toBeInTheDocument();
  });

  it('lets admins manage regular members but protects the owner and other admins', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const snapshot = { ...props.snapshot!, members: [...props.snapshot!.members, { userId: 'admin', name: 'Team Admin', email: 'admin@example.com', role: 'admin' as const, joinedAt: '' }] };
    render(<TeamManagementDialog {...props} currentUserRole="admin" snapshot={snapshot} />);
    expect(screen.queryByRole('combobox', { name: '調整 Enoch 的權限' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: '調整 Team Admin 的權限' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '移除 Team Admin' })).not.toBeInTheDocument();
    const role = screen.getByRole('combobox', { name: '調整 Joseph 的權限' });
    expect(within(role).getByRole('option', { name: '總管理員' })).toBeInTheDocument();
    expect(within(role).queryByRole('option', { name: '團隊擁有者' })).not.toBeInTheDocument();
    expect(within(role).queryByRole('option', { name: '歌單管理員' })).not.toBeInTheDocument();
    await user.selectOptions(role, 'editor');
    expect(props.onUpdateRole).toHaveBeenCalledWith('member', 'editor');
    await user.selectOptions(role, 'admin');
    expect(props.onUpdateRole).toHaveBeenLastCalledWith('member', 'admin');
  });

  it('removes member controls when the acting admin loses administration access', () => {
    const props = makeProps();
    const { rerender } = render(<TeamManagementDialog {...props} currentUserRole="admin" />);
    expect(screen.getByRole('combobox', { name: '調整 Joseph 的權限' })).toBeInTheDocument();
    rerender(<TeamManagementDialog {...props} currentUserRole="editor" />);
    expect(screen.queryByRole('combobox', { name: '調整 Joseph 的權限' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '移除 Joseph' })).not.toBeInTheDocument();
    expect(props.onUpdateRole).not.toHaveBeenCalled();
  });

  it('reverts failed role changes to the server snapshot and permits retry', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const onUpdateRole = vi.fn().mockRejectedValue(new Error('網路中斷'));
    const snapshot = { ...props.snapshot!, members: props.snapshot!.members.map((member) => member.userId === 'member' ? { ...member, role: 'editor' as const } : member) };
    render(<TeamManagementDialog {...props} snapshot={snapshot} onUpdateRole={onUpdateRole} />);
    await user.selectOptions(screen.getByLabelText('調整 Joseph 的權限'), 'viewer');
    expect(await screen.findByRole('alert')).toHaveTextContent('網路中斷');
    expect(screen.getByRole('combobox', { name: '調整 Joseph 的權限' })).toHaveValue('editor');
    expect(screen.getByRole('combobox', { name: '調整 Joseph 的權限' })).toBeEnabled();
    await user.selectOptions(screen.getByLabelText('調整 Joseph 的權限'), 'viewer');
    expect(onUpdateRole).toHaveBeenCalledTimes(2);
  });

  it('blocks competing changes, removal, invitations and closing until a role change completes', async () => {
    const props = makeProps();
    let finish!: () => void;
    const onUpdateRole = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    const { rerender } = render(<TeamManagementDialog {...props} onUpdateRole={onUpdateRole} />);
    const role = screen.getByRole('combobox', { name: '調整 Joseph 的權限' });
    fireEvent.change(role, { target: { value: 'editor' } });
    fireEvent.change(role, { target: { value: 'admin' } });
    expect(onUpdateRole).toHaveBeenCalledExactlyOnceWith('member', 'editor');
    expect(role).toBeDisabled();
    expect(screen.getByRole('button', { name: '移除 Joseph' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '邀請' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '關閉團隊管理' })).toBeDisabled();
    finish();
    await waitFor(() => expect(role).toBeEnabled());
    rerender(<TeamManagementDialog {...props} snapshot={{ ...props.snapshot!, members: props.snapshot!.members.map((member) => member.userId === 'member' ? { ...member, role: 'editor' as const } : member) }} />);
    expect(role).toHaveValue('editor');
  });

  it('removes a recipient’s controls immediately when they become a protected administrator', () => {
    const props = makeProps();
    const { rerender } = render(<TeamManagementDialog {...props} currentUserRole="admin" />);
    expect(screen.getByRole('combobox', { name: '調整 Joseph 的權限' })).toBeInTheDocument();
    rerender(<TeamManagementDialog {...props} currentUserRole="admin" snapshot={{ ...props.snapshot!, members: props.snapshot!.members.map((member) => member.userId === 'member' ? { ...member, role: 'admin' as const } : member) }} />);
    expect(screen.queryByRole('combobox', { name: '調整 Joseph 的權限' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '移除 Joseph' })).not.toBeInTheDocument();
  });

  it('shows actual recipient scope without putting scope disclosure in the role-editing path', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const snapshot = { ...props.snapshot!, members: props.snapshot!.members.map((member) => member.userId === 'member' ? {
      ...member, role: 'viewer' as const,
      scope: {
        projects: [{ id: 'project', name: '青年敬拜', archived: false }],
        setlists: [{ id: 'list', name: '週五歌單', projectId: 'project', archived: false, access: 'assigned' as const }],
      },
    } : member) };
    const { rerender } = render(<TeamManagementDialog {...props} snapshot={snapshot} />);
    const row = screen.getByText('Joseph').closest('li')!;
    expect(within(row).getByText(/1 個專案 · 1 份歌單/)).toBeInTheDocument();
    expect(within(row).getByRole('combobox', { name: '調整 Joseph 的權限' })).toBeEnabled();
    await user.click(within(row).getByText(/1 個專案 · 1 份歌單/));
    expect(within(row).getByText('專案管理員 · 歌單管理員')).toBeVisible();
    const filter = screen.getByRole('combobox', { name: '權限篩選' });
    expect(within(filter).getByRole('option', { name: '歌單管理員 (1)' })).toBeInTheDocument();
    expect(within(filter).getByRole('option', { name: '一般成員 (0)' })).toBeInTheDocument();
    await user.selectOptions(filter, 'project_manager');
    expect(within(row).getByText('青年敬拜')).toBeVisible();
    await user.selectOptions(filter, 'all');
    expect(within(row).getByText('週五歌單')).toBeVisible();
    expect(within(row).getByText('歌單管理員')).toBeVisible();
    expect(props.onUpdateRole).not.toHaveBeenCalled();
    await user.selectOptions(within(row).getByRole('combobox', { name: '調整 Joseph 的權限' }), 'editor');
    expect(props.onUpdateRole).toHaveBeenCalledExactlyOnceWith('member', 'editor');

    rerender(<TeamManagementDialog {...props} snapshot={{ ...snapshot, members: snapshot.members.map((member) => member.userId === 'member' ? { ...member, role: 'editor' as const, scope: undefined } : member) }} />);
    expect(within(row).queryByText(/1 個專案 · 1 份歌單/)).not.toBeInTheDocument();
    expect(within(row).getByText(/全部歌曲 · 依個別任命/)).toBeInTheDocument();
  });

  it('switches to pending invitations and copies or revokes the selected invitation', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    render(<TeamManagementDialog {...props} />);
    expect(screen.queryByText(invite.email)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /待接受\s*1/ }));
    expect(screen.getByText(invite.email)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '複製連結' }));
    expect(props.onCopyInvite).toHaveBeenCalledWith(invite);
    expect(await screen.findByRole('button', { name: '已複製' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消邀請' }));
    expect(props.onRevokeInvite).toHaveBeenCalledWith(invite.id);
  });

  it('submits an invitation with the selected email and role without losing input when changing views', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    function Harness() {
      const [email, setEmail] = useState('');
      const [role, setRole] = useState(props.inviteRole);
      return <TeamManagementDialog {...props} inviteEmail={email} inviteRole={role} onEmailChange={setEmail} onRoleChange={setRole} onCreateInvite={async () => { props.onEmailChange(email); props.onRoleChange(role); await props.onCreateInvite(); }} />;
    }
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: '邀請' }));
    await user.type(screen.getByLabelText('電子郵件'), 'new@example.com');
    await user.selectOptions(screen.getByLabelText('成員權限'), 'editor');
    await user.click(screen.getByRole('button', { name: '返回成員名單' }));
    await user.click(screen.getByRole('button', { name: '邀請' }));
    expect(screen.getByLabelText('電子郵件')).toHaveValue('new@example.com');
    await user.click(screen.getByRole('button', { name: '建立邀請連結' }));
    expect(props.onCreateInvite).toHaveBeenCalledOnce();
    expect(props.onEmailChange).toHaveBeenCalledWith('new@example.com');
    expect(props.onRoleChange).toHaveBeenCalledWith('editor');
  });

  it('shows load and clipboard failures inside the modal and blocks closing during a mutation', async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const { rerender } = render(<TeamManagementDialog {...props} snapshot={null} error="載入失敗" />);
    expect(screen.getByRole('alert')).toHaveTextContent('載入失敗');
    await user.click(screen.getByRole('button', { name: '重新載入' }));
    expect(props.onRetry).toHaveBeenCalledOnce();
    rerender(<TeamManagementDialog {...props} error="重新整理失敗" />);
    expect(screen.getByRole('combobox', { name: '調整 Joseph 的權限' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '重新載入' }));
    expect(props.onRetry).toHaveBeenCalledTimes(2);
    rerender(<TeamManagementDialog {...props} creatingInvite />);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '關閉團隊管理' })).toBeDisabled();
    rerender(<TeamManagementDialog {...props} onCopyInvite={vi.fn().mockResolvedValue(false)} />);
    await user.click(screen.getByRole('button', { name: /待接受\s*1/ }));
    await user.click(screen.getByRole('button', { name: '複製連結' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('無法複製連結'));
    expect(screen.queryByRole('button', { name: '已複製' })).not.toBeInTheDocument();
  });
});

describe('Team permissions dashboard', () => {
  const createDashboard = () => {
    const managers = new Set(['lead']);
    const candidates = [{userId:'first',name:'晨光'},{userId:'second',name:'小溪'}];
    return {
      projects:[{id:'p',name:'禱告會'}],
      setlists:[{id:'s',name:'早堂',projectId:'p'},{id:'other',name:'早堂',projectId:null}],
      loadRoster:vi.fn(async () => ({activeToken:null,activeCreatedAt:null,canAppointSetlistManagers:true,canAppointProjectManagers:true,
        participantCount:managers.size+2,participants:[
          {userId:'owner',name:'恩',email:'',joinedAt:'',teamRole:'owner' as const,sources:[]},
          {userId:'pap',name:'樹',email:'',joinedAt:'',sources:[{kind:'project' as const,id:'p',name:'禱告會',role:'manager' as const}]},
          ...[...managers].map(userId=>({userId,name:candidates.find(c=>c.userId===userId)?.name ?? '雙重職務',email:'',joinedAt:'',teamRole:'editor' as const,
            sources:[{kind:'setlist' as const,id:'s',name:'早堂',role:'manager' as const}]})),
        ]})),
      loadManagerCandidates:vi.fn(async()=>candidates.filter(person=>!managers.has(person.userId))),
      onAppointManager:vi.fn(async(_kind:string,_id:string,userId:string)=>{managers.add(userId);}),
      onRevokeManager:vi.fn(async(_kind:string,_id:string,userId:string)=>{managers.delete(userId);}),
    };
  };

  it('finds a named setlist, appoints two people in scope and revokes one without changing inherited or library access',async()=>{
    const user=userEvent.setup(), dashboard=createDashboard();
    render(<TeamManagementDialog {...makeProps()} currentUserRole="admin" dashboard={dashboard} initialView="permissions" ownerSettings={<h3>機密設定</h3>}/>);
    expect(screen.queryByRole('button',{name:'擁有者設定'})).toBeNull();
    expect(dashboard.loadRoster).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button',{name:/歌單\s*2/}));
    await user.type(screen.getByRole('textbox',{name:'搜尋歌單或所屬專案'}),'禱告會');
    const open=screen.getByRole('button',{name:'早堂 · 禱告會'});
    open.focus(); await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading',{name:'早堂'})).toHaveFocus();
    expect(dashboard.loadRoster).toHaveBeenCalledWith('setlist','s');
    expect(await screen.findByText('繼承自專案 · 禱告會')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'樹的歌單管理職務'})).toBeNull();
    const managerRow=screen.getByText('雙重職務').closest('li')!;
    expect(within(managerRow).getByText('歌曲庫管理員')).toBeVisible();
    expect(within(managerRow).getByText('歌單管理員')).toBeVisible();
    for(const [id,name] of [['first','晨光'],['second','小溪']]) {
      await user.click(await screen.findByRole('button',{name:'任命歌單管理員'}));
      await user.selectOptions(await screen.findByLabelText('選擇成員'),id);
      await user.click(screen.getByRole('button',{name:'確認任命'}));
      await screen.findByRole('button',{name:name+'的歌單管理職務'});
      expect(dashboard.onAppointManager).toHaveBeenCalledWith('setlist','s',id);
    }
    // Same flow as every member page: tap the role badge, choose revoke, confirm in the row.
    const remove=screen.getByRole('button',{name:'晨光的歌單管理職務'});
    await user.click(remove);
    await user.click(await screen.findByRole('menuitem',{name:'解除歌單管理員'}));
    expect(screen.getByRole('button',{name:'取消'})).toHaveFocus();
    await user.keyboard('{Enter}'); await waitFor(()=>expect(remove).toHaveFocus());
    expect(dashboard.onRevokeManager).not.toHaveBeenCalled();
    await user.click(remove); await user.click(await screen.findByRole('menuitem',{name:'解除歌單管理員'}));
    await user.click(within(screen.getByRole('group',{name:'解除晨光的歌單管理員？'})).getByRole('button',{name:'解除歌單管理員'}));
    await screen.findByText('已解除晨光在「早堂」的管理職務。');
    expect(dashboard.onRevokeManager).toHaveBeenCalledWith('setlist','s','first');
    expect(await screen.findByRole('button',{name:'小溪的歌單管理職務'})).toBeVisible();
    await waitFor(()=>expect(screen.queryByRole('button',{name:'晨光的歌單管理職務'})).toBeNull());
    await user.click(screen.getByRole('button',{name:'返回專案與歌單'}));
    expect(screen.getByRole('button',{name:'早堂 · 禱告會'})).toHaveFocus();
  });

  it('opens a resource from a member’s scope and limits owner settings to the current owner',async()=>{
    const user=userEvent.setup(), opts=makeProps(), dashboard=createDashboard();
    opts.snapshot!.members[1].scope={projects:[{id:'p',name:'禱告會',archived:false}],setlists:[]};
    const props={...opts,dashboard,ownerSettings:<h3>移轉團隊所有權</h3>};
    const view=render(<TeamManagementDialog {...props}/>);
    await user.click(screen.getByRole('button',{name:'擁有者設定'}));
    expect(screen.getByRole('heading',{name:'移轉團隊所有權'})).toBeVisible();
    view.rerender(<TeamManagementDialog {...props} ownerActionBusy/>);
    expect(screen.getByRole('button',{name:'專案與歌單'})).toBeDisabled();
    expect(screen.getByRole('button',{name:'關閉團隊管理'})).toBeDisabled();
    fireEvent(screen.getByRole('dialog'),new Event('cancel',{cancelable:true}));
    expect(props.onClose).not.toHaveBeenCalled();
    view.rerender(<TeamManagementDialog {...props} currentUserRole="admin"/>);
    expect(screen.queryByRole('heading',{name:'移轉團隊所有權'})).toBeNull();
    expect(screen.queryByRole('button',{name:'擁有者設定'})).toBeNull();
    const row=screen.getByText('Joseph').closest('li')!;
    await user.click(row.querySelector('summary')!);
    await user.click(within(row).getByRole('button',{name:'禱告會'}));
    expect(await screen.findByRole('heading',{name:'禱告會'})).toBeVisible();
    expect(dashboard.loadRoster).toHaveBeenCalledWith('project','p');
  });

  it('ignores a late roster, supports retry and honors the current roster authority',async()=>{
    const user=userEvent.setup(), dashboard=createDashboard();
    let finish!: (value:Awaited<ReturnType<typeof dashboard.loadRoster>>) => void;
    const previous=await dashboard.loadRoster();
    dashboard.loadRoster.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockRejectedValueOnce(Error('offline'))
      .mockResolvedValue({...previous,canAppointProjectManagers:false,canAppointSetlistManagers:false});
    render(<TeamManagementDialog {...makeProps()} language="en" dashboard={dashboard} initialView="permissions"/>);
    await user.click(screen.getByRole('button',{name:'禱告會'}));
    await user.click(screen.getByRole('button',{name:'Back to projects and setlists'}));
    await user.click(screen.getByRole('button',{name:/Setlists\s*2/}));
    await user.click(screen.getByRole('button',{name:'早堂 · Unfiled setlist'}));
    await screen.findByRole('alert');
    finish(previous);
    await user.click(screen.getByRole('button',{name:'Retry'}));
    await waitFor(()=>expect(screen.getAllByText('Team Owner').length).toBeGreaterThan(0));
    expect(screen.getByText('Whole team')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Appoint a setlist manager'})).toBeNull();
    expect(dashboard.loadRoster).toHaveBeenLastCalledWith('setlist','other');
  });
});
