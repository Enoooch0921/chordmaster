import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import AiReviewPage from './AiReviewPage';
import { type AiProjectProposal, type AiScoreProposal, type AiSetlistProposal } from '../lib/aiProposals';
import type { Song } from '../types';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), signIn: vi.fn(), auth: vi.fn(), gateway: false }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('../lib/auth', () => ({ useSupabaseAuth: mocks.auth, signInWithGoogleRedirect: mocks.signIn }));
vi.mock('../lib/aiNavigation', async load => ({ ...await load<typeof import('../lib/aiNavigation')>(), get isAiReviewGateway() { return mocks.gateway; } }));


const id = '35a215dd-cecb-4096-8d82-5d37de747cb4';
const meta = { id, created_at:new Date().toISOString(), status: 'pending' as const, expires_at: new Date(Date.now() + 600000).toISOString(), receipt: null };
const setlist: AiSetlistProposal = {
  ...meta, title:'週日早堂', kind: 'edit_setlist', preview: { name: '週日早堂',
    before: [{ entry_id: 'first', title: '測試曲', key: 'C' }, { entry_id: 'second', title: '測試曲', key: 'D', bpm: 72 }],
    after: [{ entry_id: 'second', title: '測試曲', key: 'G', bpm: 80 }, { entry_id: 'first', title: '測試曲', key: 'C' }] },
};
const source: Song = { title: '原稿標題', originalKey:'C', currentKey:'C', originalKeyUnspecified:true, timeSignature:'4/4',
  timeSignatureUnspecified: true,
  sections: [{ title:'副歌', bars:[{ chords:['Am','G'], chordTimingUnspecified:true, repeatEnd:true }, { chords:[], unmeteredChordLines:[['C','Am'],['G']] }] }] };
const proposal: AiScoreProposal = { ...meta, title: source.title, kind: 'import_score', preview: {
  title: source.title, score: source, library_name:'我的曲庫', questions:['待檢查：第 2 頁副歌末拍是 G/B 嗎？'], duplicates:[] } };
const view = () => render(<MemoryRouter initialEntries={['/ai/review/' + id]}><Routes><Route path="/ai/review/:id" element={<AiReviewPage />} /></Routes></MemoryRouter>);
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  mocks.rpc.mockReset();
  mocks.gateway = false;
  mocks.auth.mockReturnValue({ user: { id: 'owner' }, status:'authenticated' });
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('zh-TW');
});

describe('AI proposal review', () => {
  it('signs in to the same review link and never fetches or confirms a proposal while signed out', async () => {
    mocks.auth.mockReturnValue({ user: null, status:'unauthenticated' });
    view();
    fireEvent.click(screen.getByRole('button', {name:'使用 Google 登入'}));
    expect(mocks.signIn).toHaveBeenCalledWith('/ai/review/' + id);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('shows each occurrence of a repeated song and sends a single confirmation after the human chooses it', async () => {
    let finish: (value: unknown) => void;
    mocks.rpc.mockResolvedValueOnce({data:setlist}).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    view();
    await screen.findByRole('heading', {name:'週日早堂'});
    const [, first, second] = screen.getAllByRole('row');
    expect(within(first).getAllByRole('cell').map(x => x.textContent)).toEqual(['原本 2 → 改為 1', '原本 D → 改為 G', '原本 72 → 改為 80']);
    expect(within(second).getAllByRole('cell')[1]).toHaveTextContent('C');
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    const button = screen.getByRole('button', {name:'套用歌單變更'});
    fireEvent.click(button); fireEvent.click(button);
    expect(mocks.rpc).toHaveBeenLastCalledWith('mcp_confirm', {p_id:id});
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    finish!({data:{...setlist,status:'confirmed',preview:null,receipt:{resource_type:'setlist',resource_id:'service',library_id:null}}});
    await screen.findByText('歌單已儲存。');
    expect(screen.getByRole('link',{name:'開啟歌單'})).toHaveAttribute('href','/?setlist=service');
    expect(screen.queryByRole('button', {name:'套用歌單變更'})).toBeNull();
  });

  it('saves score corrections separately, reviews duplicate titles, and confirms the exact reviewed revision', async () => {
    let revised: Song;
    mocks.rpc.mockImplementation(async (name, args) => {
      if (name === 'mcp_get_proposal') return { data:proposal };
      if (name === 'mcp_revise_score') {
        revised = args.p_score;
        return { data:{ ...proposal, title:revised.title, preview: { ...proposal.preview, title:revised.title, score:revised, duplicates:[{id:'existing',title:revised.title}] } } };
      }
      if (name === 'mcp_confirm') return {data:{ ...proposal,status:'confirmed',preview:null }};
      throw Error('Unexpected call');
    });
    view();
    await screen.findByText(proposal.preview.questions[0]);
    fireEvent.click(screen.getByRole('button',{name:'修正草稿'}));
    fireEvent.change(screen.getByLabelText('歌名'), { target:{ value:'修訂後的標題' } });
    fireEvent.change(screen.getByLabelText('和弦（空白分隔，拍位未定）'), {target:{value:'Am G/B'}});
    expect(screen.queryByRole('button',{name:'新增至個人曲庫'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'儲存草稿並重新預覽'}));
    await screen.findByText(/曲庫有 1 首同名歌曲/);
    expect(revised!).toEqual({ ...source,title:'修訂後的標題',sections:[{ ...source.sections[0],bars:[{...source.sections[0].bars[0],chords:['Am','G/B']},source.sections[0].bars[1]] }] });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2,'mcp_revise_score',{p_id:id,p_score:revised!,p_expected_score:source});
    fireEvent.click(screen.getByRole('button',{name:'新增至個人曲庫'}));
    await screen.findByText('已新增至曲庫。');
    expect(screen.queryByText(proposal.preview.questions[0])).toBeNull();
    expect(mocks.rpc).toHaveBeenLastCalledWith('mcp_confirm',{p_id:id,p_score:revised!});
  });

  it('names the resolved team on the final action when two teams could use the same setlist name', async () => {
    const teamSetlist = { ...setlist, preview: { ...setlist.preview,
      library_name: '晚堂團隊', library_kind: 'team', library_id: 'evening-team' } };
    mocks.rpc.mockResolvedValueOnce({ data: teamSetlist })
      .mockResolvedValueOnce({ data: { ...teamSetlist, status: 'confirmed', preview: null } });
    view();
    expect(await screen.findByText('團隊歌曲庫')).toBeVisible();
    fireEvent.click(screen.getByText('查看曲庫識別碼'));
    expect(screen.getByText('evening-team')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '套用歌單變更 · 晚堂團隊' }));
    await screen.findByText('歌單已儲存。');
    expect(mocks.rpc).toHaveBeenLastCalledWith('mcp_confirm', { p_id: id });
  });

  it('explains a stale preview without claiming success and allows a fresh read', async () => {
    mocks.rpc.mockResolvedValueOnce({data:setlist}).mockResolvedValueOnce({error:{message:'Proposal conflict: setlist changed'}})
      .mockResolvedValueOnce({data:{...setlist,status:'expired',preview:null}});
    view();
    fireEvent.click(await screen.findByRole('button',{name:'套用歌單變更'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('請重新載入');
    fireEvent.click(screen.getByRole('button',{name:'重新載入'}));
    await screen.findByText('這份提案已到期。請回到 AI 對話重新產生。');
    await waitFor(() => expect(screen.queryByRole('button',{name:'套用歌單變更'})).toBeNull());
  });

  it('reviews a project on the neutral origin and links explicitly to the regular workspace after saving', async () => {
    mocks.gateway = true;
    const signOut = vi.fn().mockResolvedValue(undefined);
    mocks.auth.mockReturnValue({ user: { id: 'owner', email: 'owner@example.invalid' }, status: 'authenticated', signOut });
    const project: AiProjectProposal = { ...meta, title: '節期專案', kind: 'edit_project',
      preview: { before_name: '原專案', name: '節期專案', archived: false, library_name: '敬拜團' } };
    mocks.rpc.mockResolvedValueOnce({ data: project }).mockResolvedValueOnce({ data: {
      ...project, status: 'confirmed', preview: null, receipt: { resource_type: 'project', resource_id: 'advent', library_id: 'band' },
    } });
    view();
    expect(await screen.findByText('原專案')).toBeVisible();
    expect(screen.getByText('owner@example.invalid')).toBeVisible();
    expect(screen.getByRole('link', { name: '我的 AI' })).toHaveAttribute('href', '/ai');
    fireEvent.click(screen.getByRole('button', { name: '套用專案變更' }));
    expect(await screen.findByRole('link', { name: '開啟專案' })).toHaveAttribute('href', 'https://enoooch0921.github.io/chordmaster/?project=advent&team=band');
    expect(mocks.rpc).toHaveBeenLastCalledWith('mcp_confirm', { p_id: id });
    fireEvent.click(screen.getByRole('button', { name: '登出' }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('shows the YouTube excerpt and team library without inserting source metadata into the confirmation payload', async () => {
    const videoProposal: AiScoreProposal = { ...proposal, preview: { ...proposal.preview, library_name: '敬拜團', library_kind: 'team',
      source: { kind: 'youtube', youtube_video_id: 'A1B2C3D4E5F', start_seconds: 130, end_seconds: 392 },
      questions: ['02:30 主歌的低音是 D 嗎？'],
    } };
    mocks.rpc.mockResolvedValueOnce({ data: videoProposal }).mockResolvedValueOnce({ data: { ...videoProposal, status: 'confirmed', preview: null } });
    view();
    expect(await screen.findByRole('link', { name: /到 YouTube 對照原影片 02:10–06:32/ })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=A1B2C3D4E5F&t=130s');
    expect(screen.getByText('02:30 主歌的低音是 D 嗎？')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '新增至團隊曲庫' }));
    expect(mocks.rpc).toHaveBeenLastCalledWith('mcp_confirm', { p_id: id, p_score: source });
    await screen.findByText('已新增至曲庫。');
  });
});

describe('MCP chart workflows', () => {
  it('leaves duplicates unchecked and only confirms explicitly selected scores in scan order', async () => {
    const items = ['同名', '新曲', '同名'].map((title, index) => ({
      ...proposal.preview, title, score: { ...source, title }, batch_duplicate: index !== 1,
      duplicates: index === 0 ? [{ id: 'old', title }] : [],
    }));
    const batch = { ...meta, title: '掃描結果', kind: 'import_batch', preview: {
      library_id: 'personal', library_name: '我的曲庫', library_kind: 'personal', items,
    } };
    mocks.rpc.mockResolvedValueOnce({ data: batch }).mockResolvedValueOnce({
      data: { ...batch, status: 'confirmed', preview: null, receipt: { resource_type: 'song', song_ids: ['a', 'b'] } },
    });
    view();
    const [first, second, last] = await screen.findAllByRole('checkbox');
    expect(first).not.toBeChecked();
    expect(second).toBeChecked();
    expect(last).not.toBeChecked();
    fireEvent.click(second);
    expect(screen.getByRole('button', { name: '新增選取的 0 首' })).toBeDisabled();
    fireEvent.click(last);
    fireEvent.click(first);
    fireEvent.click(screen.getByRole('button', { name: '新增選取的 2 首' }));
    await screen.findByText(/已新增 2 首/);
    expect(mocks.rpc).toHaveBeenLastCalledWith('mcp_confirm', { p_id: id, p_score: [0, 2] });
  });

  it('distinguishes original chart edits from performance changes', async () => {
    const details = [{ section: '副歌', section_index: 1, bar_index: 3, before: { tempo: 90 }, after: { tempo: 96 } }];
    mocks.rpc.mockResolvedValueOnce({ data: { ...meta, title: '原譜', kind: 'edit_score',
      preview: { library_id: 'team', library_name: '團隊', song_id: 'source', details } } });
    const page = view();
    await screen.findByRole('heading', { name: /第 2 段 · 第 4 小節/ });
    expect(screen.getByText('90').tagName).toBe('S');
    expect(screen.getByText('96').tagName).toBe('STRONG');
    expect(screen.getByRole('button', { name: '套用原譜修訂' })).toBeEnabled();
    page.unmount();
    const performance = { details, before: { capo: null }, after: { capo: 3 } };
    mocks.rpc.mockResolvedValueOnce({ data: { ...setlist, preview: {
      ...setlist.preview, after: [{ ...setlist.preview.after[0], performance }],
    } } });
    view();
    await screen.findByRole('heading', { name: /本次演出/ });
    expect(screen.getByText('我的 Capo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '套用原譜修訂' })).toBeNull();
  });
});
