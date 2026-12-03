import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import AiConnectionsPage from './AiConnectionsPage';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), signedIn: true, endpoint: 'https://mcp-unit-test.invalid/mcp' }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('../lib/auth', () => ({
  useSupabaseAuth: () => mocks.signedIn
    ? { status: 'authenticated', user: { id: 'owner' } }
    : { status: 'unauthenticated', user: null },
  signInWithGoogleRedirect: vi.fn(),
}));
vi.mock('../lib/aiNavigation', async load => ({
  ...await load<typeof import('../lib/aiNavigation')>(), aiMcpEndpoint: mocks.endpoint,
}));

const targetFlags = { can_create_setlist: true, can_create_project: true, can_import_score: true };
const team = { kind: 'team', name: 'Private team name', id: 'private-team-id', ...targetFlags };
const personal = { kind: 'personal', name: 'Personal scores', id: 'personal-id', ...targetFlags };
const connections = [{ id: 'one', name: 'Rehearsal AI', scopes: ['chordmaster.read'], last_used_at: '2026-12-02T10:00:00Z' }];
const renderPage = () => render(<MemoryRouter><AiConnectionsPage /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  mocks.signedIn = true;
  mocks.rpc.mockReset();
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-US');
});

it('offers the public client guide without loading account-specific examples for a signed-out reader', () => {
  mocks.signedIn = false;
  renderPage();
  expect(screen.getByRole('textbox', { name: 'Connection URL' })).toHaveValue(mocks.endpoint);
  const picker = within(screen.getByRole('radiogroup', { name: 'Choose your AI' }));
  expect(picker.getByRole('radio', { name: 'Claude' })).toBeChecked();
  expect(picker.getByRole('radio', { name: 'Other AI' })).toBeVisible();
  fireEvent.click(screen.getByText('Use Claude Code', { selector: 'summary' }));
  expect(screen.getByText(/^claude mcp add-json/)).toHaveTextContent(mocks.endpoint);
  expect(screen.getByRole('button', { name: /Sign in to see my drafts and connections/ })).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Library for Examples' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Connected AI assistants' })).not.toBeInTheDocument();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it('offers practical lookup prompts and skips the library request for a read-only account', async () => {
  mocks.rpc.mockImplementation(async name => name === 'mcp_list_connections'
    ? { data: { connections: [], write_enabled: false } } : { data: [] });
  renderPage();
  await screen.findByRole('heading', { name: 'Connected AI assistants' });
  expect(screen.getByText(/Which setlists can I see/)).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Manage Projects' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Save a Chart to a Library' })).not.toBeInTheDocument();
  expect(mocks.rpc).not.toHaveBeenCalledWith('mcp_list_targets');
});

it('requires an explicit personal or team destination and generates matching prompts', async () => {
  mocks.rpc.mockImplementation(async name => {
    if (name === 'mcp_list_connections') return { data: { connections: [], write_enabled: true } };
    if (name === 'mcp_list_targets') return { data: { libraries: [team, personal] } };
    return { data: [] };
  });
  renderPage();
  const picker = await screen.findByRole('combobox', { name: 'Library for Examples' });
  expect(picker).toHaveValue('');
  expect(within(picker).getByRole('option', { name: 'Team • Private team name' })).toBeVisible();
  expect(within(picker).getByRole('option', { name: 'Personal • Personal scores' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Manage Projects' })).not.toBeInTheDocument();
  expect(screen.getByText(/Which setlists can I see/)).toBeVisible();
  expect(screen.getByText(/review and confirm the changes in ChordMaster/)).toBeVisible();
  expect(screen.queryByText(/private-team-id/)).not.toBeInTheDocument();

  fireEvent.change(picker, { target: { value: team.id } });
  expect(screen.getByText(/team library ‘Private team name’.*second appearance of Grace to G and 96 BPM/)).toBeVisible();
  expect(screen.getByText(/Christmas Rehearsal project in the team library ‘Private team name’/)).toBeVisible();
  expect(screen.getByText(/YouTube excerpt it can read or listen/)).toBeVisible();

  fireEvent.change(picker, { target: { value: personal.id } });
  expect(screen.getByText(/Turn this photo into an editable chord chart/)).toBeVisible();
  expect(screen.getByText(/editable chord chart for my personal library/)).toBeVisible();
  expect(screen.getByText(/the draft goes to your only personal library/)).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: '繁體中文' }));
  expect(screen.getByRole('combobox', { name: '選擇範例曲庫' })).toHaveValue(personal.id);
  expect(screen.getByText(/我的個人曲庫.*〈恩典〉第二次出現時改用 G 調、96 BPM/)).toBeVisible();
  expect(screen.getByText(/能分析的 YouTube 片段/)).toBeVisible();
  expect(screen.getByText(/草稿會送到你唯一可匯入的個人歌曲庫/)).toBeVisible();
});

it('keeps examples confined to the personal library unless the team has a write flag', async () => {
  mocks.rpc.mockImplementation(async name => {
    if (name === 'mcp_list_connections') return { data: { connections: [], write_enabled: true } };
    if (name === 'mcp_list_targets') return { data: { libraries: [personal, { kind: 'team', name: 'Viewer only', id: 'viewer-id' }] } };
    return { data: [] };
  });
  renderPage();
  expect(await screen.findByText(/Christmas Rehearsal project in my personal library/)).toBeVisible();
  expect(screen.getByText(/rehearsal setlist in my personal library/)).toBeVisible();
  expect(screen.getByText(/editable chord chart for my personal library/)).toBeVisible();
  expect(screen.queryByText(/Viewer only|viewer-id/)).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

it('disambiguates two teams with the same name and keeps a still-authorized choice on refresh', async () => {
  const secondTeam = { ...team, id: 'second-team-distinguishable-full-id', can_create_project: false, can_import_score: false };
  let available = [team, secondTeam];
  mocks.rpc.mockImplementation(async name => {
    if (name === 'mcp_list_connections') return { data: { connections: [], write_enabled: true } };
    if (name === 'mcp_list_targets') return { data: { libraries: available } };
    return { data: [] };
  });
  renderPage();
  const picker = await screen.findByRole('combobox', { name: 'Library for Examples' });
  expect(picker).toHaveValue('');
  expect(within(picker).getByRole('option', { name: `Team • ${team.name} (${team.id})` })).toBeVisible();
  expect(within(picker).getByRole('option', { name: `Team • ${secondTeam.name} (${secondTeam.id})` })).toBeVisible();
  expect(screen.getByText(/If names match, include the library ID/)).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Arrange Setlists' })).not.toBeInTheDocument();

  fireEvent.change(picker, { target: { value: secondTeam.id } });
  expect(screen.getByText(/second-team-distinguishable-full-id.*second appearance of Grace/)).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Manage Projects' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Save a Chart to a Library' })).not.toBeInTheDocument();

  available = [{ ...secondTeam, name: 'Renamed team' }, team];
  fireEvent.focus(window);
  expect(await screen.findByText(/Renamed team.*second appearance of Grace/)).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Library for Examples' })).toHaveValue(secondTeam.id);
  expect(screen.queryByText(/second-team-distinguishable-full-id/)).not.toBeInTheDocument();

  available = [team];
  fireEvent.focus(window);
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Library for Examples' })).toHaveValue(''));
  expect(screen.queryByRole('heading', { name: 'Arrange Setlists' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Renamed team/)).not.toBeInTheDocument();
  expect(screen.getByText(/Which setlists can I see/)).toBeVisible();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: team.id } });
  expect(screen.getByText(/Private team name.*second appearance of Grace/)).toBeVisible();
});

it('keeps the read example and connection list when the write target request fails', async () => {
  mocks.rpc.mockImplementation(async name => {
    if (name === 'mcp_list_connections') return { data: { connections, write_enabled: true } };
    if (name === 'mcp_list_targets') return { data: null, error: { message: 'Unavailable' } };
    return { data: [] };
  });
  renderPage();
  expect(await screen.findByText('Rehearsal AI')).toBeVisible();
  expect(screen.getByText(/Which setlists can I see/)).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Arrange Setlists' })).not.toBeInTheDocument();
});

it('ignores a stale administrator capability response after disconnecting and rechecking access', async () => {
  let loadStale: (result: unknown) => void;
  let reads = 0;
  let revoked = false;
  mocks.rpc.mockImplementation(async name => {
    if (name === 'mcp_list_connections') return { data: { connections: revoked ? [] : connections, write_enabled: !revoked } };
    if (name === 'mcp_list_targets') {
      reads += 1;
      return reads === 1 ? { data: { libraries: [team] } } : new Promise(resolve => { loadStale = resolve; });
    }
    if (name === 'mcp_revoke_connection') revoked = true;
    return { data: [] };
  });
  renderPage();
  const button = await screen.findByRole('button', { name: 'Disconnect Rehearsal AI' });
  expect(screen.getByRole('heading', { name: 'Manage Projects' })).toBeVisible();
  await act(async () => { fireEvent.focus(window); });
  expect(screen.queryByRole('heading', { name: 'Manage Projects' })).not.toBeInTheDocument();
  fireEvent.click(button);
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Disconnect' }));
  await screen.findByText('Disconnected “Rehearsal AI”.');
  await act(() => loadStale({ data: { libraries: [team] } }));
  expect(screen.queryByRole('heading', { name: 'Manage Projects' })).not.toBeInTheDocument();
  expect(screen.getByText(/Which setlists can I see/)).toBeVisible();
});
