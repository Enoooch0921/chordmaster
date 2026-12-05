import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, expect, it, vi } from 'vitest';
vi.mock('./useAnchoredPortalPanel',()=>({useAnchoredPortalPanel:()=>({panelStyle:{position:'fixed',top:0,left:0},placement:'bottom',isPositioned:true,transformOrigin:'top right'})}));
import ProjectManagementPanel, { MembersPanel } from './ProjectManagementPanel';
import type { ComponentProps } from 'react';
const project = { id:'la', name:'洛杉磯烈火', createdAt:1, updatedAt:1 };
const member = {userId:'anna',name:'安娜',email:'anna@example.invalid',role:'viewer' as const,joinedAt:''};
const list = {id:'meeting',name:'聚會一',projectId:'la',displayMode:'chord-movable-key' as const,createdAt:1,updatedAt:1,songs:[]};
beforeAll(()=>{vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}});});
const props = (extra: Partial<ComponentProps<typeof ProjectManagementPanel>> = {}): ComponentProps<typeof ProjectManagementPanel> => ({
 language:'zh',projects:[project],joinedProjects:[],setlists:[list],project:null,showArchived:false,archivedCount:0,canCreate:true,canManage:()=>true,canShare:()=>true,canViewMembers:true,memberStatus:{activeToken:null,activeCreatedAt:null,participantCount:1,participants:[member]},membersLoading:false,membersError:false,sharing:false,
 onBack:vi.fn(),onInspect:vi.fn(),onCreate:vi.fn(),onToggleArchived:vi.fn(),onOpenProject:vi.fn(),onOpenJoinedProject:vi.fn(),onOpenSetlist:vi.fn(),onRename:vi.fn(),onArchive:vi.fn(),onDelete:vi.fn(),onShare:vi.fn(),onRefreshMembers:vi.fn(),onRoleChange:vi.fn().mockResolvedValue(undefined),onRemoveMember:vi.fn(),...extra
});
it('shows either the project index or one detail and returns focus to the opened project',()=>{
 const options=props();const view=render(<ProjectManagementPanel {...options}/>);
 const row=screen.getByRole('button',{name:/洛杉磯烈火/});fireEvent.click(row);expect(options.onInspect).toHaveBeenCalledWith('la');
 view.rerender(<ProjectManagementPanel {...options} project={project}/>);
 expect(screen.queryByRole('button',{name:/洛杉磯烈火/})).toBeNull();
 expect(screen.queryByRole('button',{name:'新增'})).toBeNull();
 expect(screen.getByText('安娜')).toBeVisible();expect(screen.getByRole('combobox',{name:'安娜的專案分享權限'})).toHaveValue('viewer');
 fireEvent.click(screen.getByRole('button',{name:'返回專案管理'}));expect(options.onInspect).toHaveBeenLastCalledWith(null);
 view.rerender(<ProjectManagementPanel {...options}/>);
 expect(screen.getByRole('button',{name:/洛杉磯烈火/})).toHaveFocus();
});
it('shows explicit role choices without duplicating the project setlist list',async()=>{
 const options=props({project});render(<ProjectManagementPanel {...options}/>);
 const headings=screen.getAllByRole('heading',{level:3}).map(node=>node.textContent);
 expect(headings).toEqual(['專案成員與權限1']);
 expect(screen.queryByRole('button',{name:/聚會一/})).toBeNull();
 fireEvent.change(screen.getByRole('combobox',{name:'安娜的專案分享權限'}),{target:{value:'manager'}});
 await waitFor(()=>expect(options.onRoleChange).toHaveBeenCalledWith(project,member,'manager'));
 expect(screen.getByText('可管理專案內的所有歌單。')).toBeVisible();
});
it('keeps project destruction in a menu and honors management permissions',async()=>{
 const options=props({project});const view=render(<ProjectManagementPanel {...options}/>);
 expect(screen.queryByRole('menuitem',{name:'刪除專案'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'更多專案操作'}));
 fireEvent.click(await screen.findByRole('menuitem',{name:'歸檔專案'}));expect(options.onArchive).toHaveBeenCalledWith(project);
 view.rerender(<ProjectManagementPanel {...options} canManage={()=>false}/>);
 fireEvent.click(screen.getByRole('button',{name:'更多專案操作'}));
 await screen.findByRole('menuitem',{name:'開啟專案歌單'});
 expect(screen.queryByRole('menuitem',{name:'刪除專案'})).toBeNull();expect(screen.queryByRole('menuitem',{name:'重新命名'})).toBeNull();
});
it('keeps existing members mounted while refreshing and provides error recovery',()=>{
 const options=props({project,membersLoading:true});const view=render(<ProjectManagementPanel {...options}/>);
 expect(screen.getByText('安娜')).toBeVisible();expect(screen.getByRole('combobox',{name:'安娜的專案分享權限'})).toBeDisabled();
 view.rerender(<ProjectManagementPanel {...options} membersLoading={false} membersError/>);
 expect(screen.getByRole('alert')).toHaveTextContent('無法載入成員');
 fireEvent.click(screen.getByRole('button',{name:'重新整理成員'}));expect(options.onRefreshMembers).toHaveBeenCalledWith('la');
});
it('shows empty member and setlist guidance without inventing participants',()=>{
 render(<ProjectManagementPanel {...props({project,setlists:[],memberStatus:{activeToken:null,activeCreatedAt:null,participantCount:0,participants:[]}})}/>);
 expect(screen.getByText(/尚無共享成員/)).toBeVisible();
});

it('lists only the individually shared setlists for a child-only member and keeps their controls in the setlist', () => {
  const setlistMember = { ...member, teamRole:'editor' as const, sources: [
    { kind: 'setlist' as const, id: 'first', name: '上午聚會', role: 'manager' as const },
    { kind: 'setlist' as const, id: 'second', name: '晚禱', role: 'viewer' as const },
  ] };
  const options = props({ project, memberStatus: { activeToken:null, activeCreatedAt:null, canManageMembers:true, participantCount:1, participants:[setlistMember] } });
  render(<ProjectManagementPanel {...options}/>);
  expect(screen.getAllByText(member.name)).toHaveLength(1);
  expect(screen.getByText('個別歌單 · 上午聚會').parentElement).toHaveTextContent('歌單管理員');
  expect(screen.getByText('個別歌單 · 晚禱').parentElement).toHaveTextContent('歌單唯讀');
  expect(screen.queryByText('直接加入專案')).toBeNull();
  expect(screen.getByText('團隊曲庫').parentElement).toHaveTextContent('歌曲庫管理員');
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('button', { name:'安娜的專案分享操作' })).toBeNull();
});

it('keeps direct and scoped memberships on one row and shows only confirmed mutation permissions', () => {
  const mixed = { ...member, sources: [
    { kind: 'project' as const, id: project.id, name: project.name, role: 'viewer' as const },
    { kind: 'setlist' as const, id: list.id, name: list.name, role: 'manager' as const },
  ] };
  const options = props({ project, memberStatus: { activeToken:null, activeCreatedAt:null, canManageMembers:true, participantCount:1, participants:[mixed] } });
  const view = render(<ProjectManagementPanel {...options}/>);
  expect(screen.getAllByText(member.name)).toHaveLength(1);
  expect(screen.getByRole('combobox')).toHaveValue('viewer');
  expect(screen.getByRole('combobox')).toHaveAccessibleDescription('直接加入專案');
  expect(screen.getByText('個別歌單 · 聚會一').parentElement).toHaveTextContent('歌單管理員');
  view.rerender(<ProjectManagementPanel {...options} memberStatus={{ ...options.memberStatus!, canManageMembers:false }}/>);
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('button', { name:'安娜的專案分享操作' })).toBeNull();
  expect(screen.getByText('直接加入專案').parentElement).toHaveTextContent('專案唯讀');
});

it.each(['owner','admin'] as const)('shows team %s as the only effective role with or without older grants', teamRole => {
  const manager = { ...member, role:'manager' as const, sources:[], teamRole };
  const status = {activeToken:null, activeCreatedAt:null, canManageMembers:true, participantCount:1, participants:[manager]};
  const options = props({project, memberStatus:status});
  const view = render(<ProjectManagementPanel {...options}/>);
  const label = teamRole === 'owner' ? '團隊擁有者' : '總管理員';
  expect(screen.getByText(label).parentElement).toHaveTextContent('全團隊');
  const direct = {...manager, sources:[{kind:'project' as const, id:project.id, name:project.name, role:'viewer' as const},
    {kind:'setlist' as const,id:list.id,name:list.name,role:'manager' as const}]};
  view.rerender(<ProjectManagementPanel {...options} memberStatus={{...status,participants:[direct]}}/>);
  expect(screen.getByText(label).parentElement).toHaveTextContent('全團隊');
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByText('專案唯讀')).toBeNull();
  expect(screen.queryByText('歌單管理員')).toBeNull();
  expect(screen.queryByRole('button',{name:'安娜的專案分享操作'})).toBeNull();
  view.rerender(<ProjectManagementPanel {...options} language="en" memberStatus={{...status,canManageMembers:false,participants:[direct]}}/>);
  expect(screen.getByText(teamRole === 'owner' ? 'Team Owner' : 'Team Admin').parentElement).toHaveTextContent('Whole team');
  expect(screen.queryByText('Project viewer')).toBeNull();
});

it('shows project role names in English and saves their unchanged sharing values', async () => {
  const guest = { ...member, sources: [
    { kind: 'project' as const, id: project.id, name: project.name, role: 'viewer' as const },
    { kind: 'setlist' as const, id: list.id, name: list.name, role: 'manager' as const },
  ] };
  const options = props({ project, language: 'en', memberStatus: {
    canManageMembers: true, participants: [guest], participantCount: 1, activeToken: null, activeCreatedAt: null,
  } });
  render(<ProjectManagementPanel {...options}/>);
  expect(screen.getByText('Setlist manager')).toBeVisible();
  const select = screen.getByRole('combobox');
  expect(select).toHaveAccessibleDescription('Joined project directly');
  expect(within(select).getByRole('option', { name: 'Project viewer' })).toHaveValue('viewer');
  const manager = within(select).getByRole('option', { name: 'Project manager' });
  expect(manager).toHaveValue('manager');
  fireEvent.change(select, { target: { value: 'manager' } });
  await waitFor(() => expect(options.onRoleChange).toHaveBeenCalledWith(project, guest, 'manager'));
});


it('only offers verified team administrators an appointment and loads candidates on demand', async () => {
  const candidate = {userId:'solo',name:'只加入歌單的成員'};
  const actions = {loadManagerCandidates:vi.fn().mockResolvedValue([candidate]),onAppointManager:vi.fn().mockResolvedValue(undefined)};
  const status = {...props().memberStatus!,canManageMembers:true,canAppointProjectManagers:false};
  const options = props({project,...actions, memberStatus:status});
  const view = render(<ProjectManagementPanel {...options}/>);
  expect(screen.queryByRole('button',{name:'任命專案管理員'})).toBeNull();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByRole('button',{name:'安娜的專案分享操作'})).toBeVisible();
  view.rerender(<ProjectManagementPanel {...options} memberStatus={{...status,canAppointProjectManagers:true}}/>);
  const trigger = screen.getByRole('button',{name:'任命專案管理員'});
  expect(actions.loadManagerCandidates).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  const select = await screen.findByRole('combobox',{name:'選擇成員'});
  expect(actions.loadManagerCandidates).toHaveBeenCalledWith('project',project.id);
  const confirm = screen.getByRole('button',{name:'確認任命'});
  expect(confirm).toBeDisabled();
  fireEvent.change(select,{target:{value:candidate.userId}});
  fireEvent.click(confirm);
  await screen.findByText('已任命只加入歌單的成員為專案管理員。');
  expect(trigger).toHaveFocus();
  expect(actions.onAppointManager).toHaveBeenCalledWith('project',project.id,candidate.userId);
  expect(screen.queryByRole('combobox',{name:'選擇成員'})).toBeNull();
});

it('preserves project manager authority and restricts other project managers from changing their role', () => {
  const manager = {...member, sources:[{kind:'project' as const,id:project.id,name:project.name,role:'manager' as const},
    {kind:'setlist' as const,id:list.id,name:list.name,role:'viewer' as const}]};
  render(<ProjectManagementPanel {...props({project,memberStatus:{...props().memberStatus!,canManageMembers:true,canAppointProjectManagers:false,participants:[manager]}})}/>);
  expect(screen.getByText('專案管理員')).toBeVisible();
  expect(screen.getByText('歌單唯讀')).not.toBeVisible();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('button',{name:'安娜的專案分享操作'})).toBeNull();
});

it('recovers candidate loading and appointment failures and clears the picker on project change', async () => {
  const candidate = {userId:'solo',name:'Alex'};
  const load = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValue([candidate]);
  const appoint = vi.fn().mockRejectedValueOnce(Error('permission changed'));
  const opts=props({project,language:'en',memberStatus:{...props().memberStatus!,canAppointProjectManagers:true},loadManagerCandidates:load,onAppointManager:appoint});
  const view = render(<ProjectManagementPanel {...opts}/>);
  fireEvent.click(screen.getByRole('button',{name:'Appoint a project manager'}));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button',{name:'Retry'}));
  const select=await screen.findByRole('combobox',{name:'Choose a member'});
  fireEvent.change(select,{target:{value:candidate.userId}});
  fireEvent.click(screen.getByRole('button',{name:'Confirm appointment'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Appointment failed');
  view.rerender(<ProjectManagementPanel {...opts} project={{...project,id:'other'}}/>);
  expect(screen.getByRole('button',{name:'Appoint a project manager'})).toHaveAttribute('aria-expanded','false');
  expect(screen.queryByRole('combobox',{name:'Choose a member'})).toBeNull();
  expect(appoint).toHaveBeenCalledOnce();
});


it('delegates only this setlist even when the actor cannot administer sharing, and represents inherited management once',async()=>{
  const editor = {userId:'songEditor',name:'編輯同工',email:'',joinedAt:'',teamRole:'editor' as const,
    sources:[{kind:'setlist' as const,id:list.id,name:list.name,role:'manager' as const}]};
  const inherited = {userId:'projectLead',name:'專案同工',email:'',joinedAt:'',sources:[
    {kind:'project' as const,id:project.id,name:project.name,role:'manager' as const},
    {kind:'setlist' as const,id:list.id,name:list.name,role:'manager' as const}
  ]};
  const candidates = [{userId:'new',name:'團隊成員'}];
  const load = vi.fn().mockResolvedValue(candidates);
  const appoint = vi.fn().mockResolvedValue(undefined);
  const revoke = vi.fn();
  const opts: ComponentProps<typeof MembersPanel> = {language:'zh',kind:'setlist',id:list.id,name:list.name,meta:'',actions:[],backLabel:'返回',onBack:vi.fn(),
    canViewMembers:true,canShare:false,memberStatus:{...props().memberStatus!,canManageMembers:false,canAppointSetlistManagers:true,participants:[editor,inherited]},
    membersLoading:false,membersError:false,sharing:false,onRefresh:vi.fn(),onShare:vi.fn(),onRoleChange:vi.fn(),onRemove:vi.fn(),
    loadManagerCandidates:load,onAppointManager:appoint,onRevokeManager:revoke};
  const view = render(<MembersPanel {...opts}/>);
  const inheritedRow = within(screen.getByText(inherited.name).closest('li')!);
  expect(inheritedRow.getByText('專案管理員')).toBeVisible();
  expect(inheritedRow.queryByText('歌單管理員')).toBeNull();
  expect(inheritedRow.queryByRole('button')).toBeNull();
  const editorRow = within(screen.getByText(editor.name).closest('li')!);
  expect(editorRow.getByText('團隊曲庫').parentElement).toHaveTextContent('管理員');
  expect(editorRow.getByText('已任命').parentElement).toHaveTextContent('歌單管理員');
  fireEvent.click(editorRow.getByRole('button',{name:'編輯同工的歌單管理職務'}));
  fireEvent.click(await screen.findByRole('menuitem',{name:'解除歌單管理員'}));
  expect(revoke).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('group',{name:'解除編輯同工的歌單管理員？'})).getByRole('button',{name:'解除歌單管理員'}));
  await waitFor(()=>expect(revoke).toHaveBeenCalledWith('setlist',list.id,editor));
  expect(opts.onRemove).not.toHaveBeenCalled();
  const button=screen.getByRole('button',{name:'任命歌單管理員'});
  fireEvent.click(button);
  fireEvent.change(await screen.findByRole('combobox',{name:'選擇成員'}),{target:{value:'new'}});
  fireEvent.click(screen.getByRole('button',{name:'確認任命'}));
  await screen.findByText('已任命團隊成員為歌單管理員。');
  expect(appoint).toHaveBeenCalledWith('setlist',list.id,'new');
  expect(load).toHaveBeenCalledWith('setlist',list.id);
  view.rerender(<MembersPanel {...opts} memberStatus={{...opts.memberStatus!,canAppointSetlistManagers:false}}/>);
  expect(screen.queryByRole('button',{name:'任命歌單管理員'})).toBeNull();
  expect(editorRow.queryByRole('button')).toBeNull();
});


it('uses the actual return destination for the index, archived projects and project details', () => {
  const opts=props({language:'en'});
  const view=render(<ProjectManagementPanel {...opts}/>);
  fireEvent.click(screen.getByRole('button',{name:'Back to projects and setlists'}));
  expect(opts.onBack).toHaveBeenCalledOnce();
  view.rerender(<ProjectManagementPanel {...opts} indexBackLabel="Sunday services"/>);
  fireEvent.click(screen.getByRole('button',{name:'Sunday services'}));
  expect(opts.onBack).toHaveBeenCalledTimes(2);
  view.rerender(<ProjectManagementPanel {...opts} project={project} archivedOnly/>);
  expect(screen.getByRole('heading',{name:/Project members and permissions/})).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Back to archived projects'}));
  view.rerender(<ProjectManagementPanel {...opts} project={project} projectBackLabel="Sunday setlists"/>);
  fireEvent.click(screen.getByRole('button',{name:'Sunday setlists'}));
  expect(opts.onInspect).toHaveBeenCalledTimes(2);
});

it('changes a listed member into a manager from their role badge', async () => {
  const viewer = { ...member, teamRole:'editor' as const, sources:[{ kind:'project' as const, id:project.id, name:project.name, role:'viewer' as const }] };
  const onAppointManager = vi.fn().mockResolvedValue(undefined);
  render(<ProjectManagementPanel {...props({ project, onAppointManager, loadManagerCandidates: vi.fn().mockResolvedValue([]),
    memberStatus:{ activeToken:null, activeCreatedAt:null, canManageMembers:true, canAppointProjectManagers:true, participantCount:1, participants:[viewer] } })}/>);
  const badge = screen.getByRole('button', { name:'安娜的專案分享操作' });
  expect(badge).toHaveTextContent('專案唯讀');
  fireEvent.click(badge);
  fireEvent.click(await screen.findByRole('menuitem', { name:'設為專案管理員' }));
  await waitFor(() => expect(onAppointManager).toHaveBeenCalledWith('project', 'la', 'anna'));
  expect(screen.getByRole('menuitem', { name:'移除專案分享權限', hidden:true })).toBeInTheDocument();
});
it('groups project members by the setlists they can open',()=>{
 const via=(userId:string,name:string,setlist:string|null)=>({userId,name,email:'',role:'viewer' as const,joinedAt:'',
  sources:setlist?[{kind:'setlist' as const,id:setlist,name:setlist,role:'viewer' as const}]:[{kind:'project' as const,id:'la',name:'洛杉磯烈火',role:'viewer' as const}]});
 const participants=[via('a','陳詠聖','禱告會歌單'),via('b','孫志偉','主日歌單'),via('c','游仁傑','禱告會歌單'),via('d','林小明',null)];
 render(<ProjectManagementPanel {...props({project,memberStatus:{activeToken:null,activeCreatedAt:null,participantCount:4,participants,canManageMembers:true}})}/>);
 const members=document.querySelector<HTMLElement>('[data-member-group="members"]')!;
 const groups=within(members).getAllByRole('region');
 expect(groups.map(group=>group.getAttribute('aria-label'))).toEqual(['整個專案','主日歌單','禱告會歌單']);
 expect(within(groups[2]).getByText('陳詠聖')).toBeVisible();expect(within(groups[2]).getByText('游仁傑')).toBeVisible();
 expect(within(groups[1]).getByText('孫志偉')).toBeVisible();expect(within(groups[0]).getByText('林小明')).toBeVisible();
});
