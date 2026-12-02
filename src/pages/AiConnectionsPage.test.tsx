import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import AiConnectionsPage from './AiConnectionsPage';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: {rpc:mocks.rpc} }));
vi.mock('../lib/auth', () => ({
  useSupabaseAuth: () => ({ status:'authenticated', user:{id:'owner'} }), signInWithGoogleRedirect: vi.fn(),
}));

const connection = { id:'test-client', name:'Practice AI', scopes:['chordmaster.read'], last_used_at:'2026-11-11T10:31:00Z' };
const details = (connected: boolean) => ({data:{connections: connected ? [connection] : [], write_enabled:true}});
const renderHub = () => render(<MemoryRouter><AiConnectionsPage /></MemoryRouter>);
beforeEach(() => {
  mocks.rpc.mockReset();
  vi.spyOn(window.navigator,'language','get').mockReturnValue('en-US');
});

it('keeps a revoked connection removed when an earlier refresh finishes late, and announces the result', async () => {
  let stale: (result: ReturnType<typeof details>) => void;
  let reads = 0;
  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === 'mcp_list_connections') {
      reads++;
      if (reads === 2) return new Promise(resolve => { stale = resolve; });
      return details(reads === 1);
    }
    return {data: name === 'mcp_list_proposals' ? [] : null};
  });
  renderHub();
  const disconnect = await screen.findByRole('button',{name:'Disconnect Practice AI'});
  fireEvent.focus(window);
  fireEvent.click(disconnect);
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
  expect(await screen.findByText('Disconnected “Practice AI”.')).toHaveAttribute('role','status');
  expect(screen.getByRole('heading',{name:'Connected AI assistants'})).toHaveFocus();
  await act(() => stale(details(true)));
  expect(screen.queryByRole('button',{name:'Disconnect Practice AI'})).toBeNull();
});

it('changes the labels, read scopes, and proposal status in place without fetching or editing the proposal', async () => {
  mocks.rpc.mockImplementation(async (name: string) => name === 'mcp_list_connections' ? details(true) :
    { data:[{ id:'draft-one',kind:'import_score',status:'pending',title:'晨光' }] });
  renderHub();
  expect(await screen.findByText('Awaiting review')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'繁體中文'}));
  expect(screen.getByRole('main')).toHaveAttribute('lang','zh-Hant');
  expect(screen.getByText('待確認').closest('a')).toHaveAttribute('href','/ai/review/draft-one');
  expect(screen.getByText('查詢歌曲與歌單')).toBeVisible();
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
});
