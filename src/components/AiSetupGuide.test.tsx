import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import AiSetupGuide from './AiSetupGuide';

vi.mock('../lib/aiNavigation', () => ({ aiMcpEndpoint: 'https://gateway.example.test/mcp' }));

let originalUrl: string;
let originalHistoryState: unknown;

beforeEach(() => {
  originalUrl = window.location.href;
  originalHistoryState = window.history.state;
  window.history.replaceState(null, '', '/ai');
});

afterEach(() => {
  window.history.replaceState(originalHistoryState, '', originalUrl);
});

it.each([
  {
    zh: false, group: 'Choose your AI', chatgpt: 'ChatGPT web', other: 'Other AI',
    heading: 'Look Up and Confirm Changes',
    oauth: /Authorize with the Google account you use for ChordMaster/,
    prompt: '“Use ChordMaster to list my three most recent setlists.”',
  },
  {
    zh: true, group: '選擇你的 AI', chatgpt: 'ChatGPT 網頁版', other: '其他 AI',
    heading: '先查詢，再確認變更',
    oauth: /用平常登入 ChordMaster 的 Google 帳號授權/,
    prompt: '「用 ChordMaster 列出我最近的三份歌單。」',
  },
])('keeps the read-only smoke test and OAuth instructions available for each client (zh=$zh)', async ({
  zh, group, chatgpt, other, heading, oauth, prompt,
}) => {
  const user = userEvent.setup();
  render(<AiSetupGuide zh={zh} />);
  const picker = within(screen.getByRole('radiogroup', { name: group }));
  const radio = (name: string) => picker.getByRole('radio', { name });
  expect(picker.getAllByRole('radio')).toEqual(['Claude', chatgpt, 'Codex', 'Muse', other].map(radio));
  expect(radio('Claude')).toBeChecked();
  const sharedHeading = screen.getByRole('heading', { name: heading });
  const shared = within(sharedHeading.parentElement!);

  for (const name of [chatgpt, 'Codex', 'Muse', other, 'Claude']) {
    const selection = radio(name);
    await user.click(selection);
    expect(picker.getByRole('radio', { checked: true })).toBe(selection);
    expect(screen.getByRole('heading', { name: heading })).toBe(sharedHeading);
    expect(shared.getByText(oauth)).toBeVisible();
    expect(shared.getByText(prompt)).toBeVisible();
  }
});

it('moves keyboard selection and focus together and preserves the choice when changing languages', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<AiSetupGuide zh={false} />);
  const picker = within(screen.getByRole('radiogroup', { name: 'Choose your AI' }));

  await user.tab();
  expect(picker.getByRole('radio', { name: 'Claude' })).toHaveFocus();
  for (const name of ['ChatGPT web', 'Codex', 'Muse', 'Other AI']) {
    await user.keyboard('{ArrowRight}');
    const selected = picker.getByRole('radio', { name });
    expect(selected).toHaveFocus();
    expect(selected).toBeChecked();
  }
  rerender(<AiSetupGuide zh />);
  const other = screen.getByRole('radio', { name: '其他 AI' });
  expect(other).toBeChecked();
  expect(other).toHaveFocus();
  await user.keyboard('{ArrowLeft}');
  expect(screen.getByRole('radio', { name: 'Muse' })).toHaveFocus();
  await user.keyboard('{ArrowLeft}');
  const codex = screen.getByRole('radio', { name: 'Codex' });
  expect(codex).toHaveFocus();
  expect(codex).toBeChecked();
  expect(document.documentElement).toHaveAttribute('data-ui-input', 'keyboard');
});

it('opens the specified client and replaces only its URL parameter when switching', async () => {
  const user = userEvent.setup();
  const historyState = { scroll: 'setlist-help' };
  window.history.replaceState(historyState, '', '/ai?client=codex&example=weekly#some-existing-anchor');
  const historyLength = window.history.length;
  render(<AiSetupGuide zh={false} />);
  expect(screen.getByRole('radio', { name: 'Codex' })).toBeChecked();
  expect(screen.getByRole('region', { name: 'Codex connection steps' })).toBeVisible();

  await user.click(screen.getByRole('radio', { name: 'Other AI' }));
  const selected = new URL(window.location.href);
  expect(selected.pathname).toBe('/ai');
  expect(selected.searchParams.get('client')).toBe('other');
  expect(selected.searchParams.get('example')).toBe('weekly');
  expect(selected.hash).toBe('#some-existing-anchor');
  expect(window.history.state).toEqual(historyState);
  expect(window.history.length).toBe(historyLength);
});

it('uses the default instructions for an unsupported client parameter', () => {
  window.history.replaceState(null, '', '/ai?client=made-up');
  render(<AiSetupGuide zh={false} />);
  expect(screen.getByRole('radio', { name: 'Claude' })).toBeChecked();
  expect(screen.getByRole('region', { name: 'Claude connection steps' })).toBeVisible();
});

it('shows the client-specific connection and troubleshooting steps', async () => {
  const user = userEvent.setup();
  render(<AiSetupGuide zh={false} />);
  const steps = (client: string) => within(screen.getByRole('region', { name: `${client} connection steps` }));

  const claude = steps('Claude');
  expect(claude.getByRole('link', { name: 'Claude on the web' })).toHaveAttribute('href', 'https://claude.ai/');
  expect(claude.getByText(/Register automatically/)).toBeVisible();
  await user.click(claude.getByText('Use Claude Code', { selector: 'summary' }));
  expect(claude.getByText(/^claude mcp add-json --scope user chordmaster/)).toBeVisible();
  expect(claude.getByText('claude mcp login chordmaster')).toBeVisible();

  await user.click(screen.getByRole('radio', { name: 'ChatGPT web' }));
  const chatgpt = steps('ChatGPT');
  expect(chatgpt.getByRole('link', { name: 'ChatGPT Plugins' })).toHaveAttribute('href', 'https://chatgpt.com/plugins');
  expect(chatgpt.getByText('OAuth', { exact: true })).toBeVisible();
  await user.click(chatgpt.getByText(/Selected ChordMaster but can’t see your setlists/, { selector: 'summary' }));
  expect(chatgpt.getByText(/list_setlists and get_setlist.*Refresh tools/)).toBeVisible();

  await user.click(screen.getByRole('radio', { name: 'Codex' }));
  const codex = steps('Codex');
  expect(codex.getByText(/Add server/)).toBeVisible();
  await user.click(codex.getByText(/Only seeing read permissions in Codex/, { selector: 'summary' }));
  expect(codex.getByText(/^codex mcp login chordmaster.*chordmaster\.read.*chordmaster\.setlist\.propose/)).toBeVisible();

  await user.click(screen.getByRole('radio', { name: 'Other AI' }));
  const other = steps('Other AI');
  expect(other.getByText(/Streamable HTTP and OAuth/)).toBeVisible();
  expect(other.getByRole('link', { name: 'See how to arrange setlists on the web' })).toHaveAttribute('href', '#setlist-edit-guide');
});

it('reveals the named compatibility guides under Other AI', async () => {
  const user = userEvent.setup();
  render(<AiSetupGuide zh={false} />);
  await user.click(screen.getByRole('radio', { name: 'Other AI' }));

  for (const { brand, steps } of [
    { brand: /Gemini/, steps: /Settings → Connected Apps/ },
    { brand: /Perplexity/, steps: /Add MCP connector → Remote/ },
    { brand: /VS Code.*Cursor/, steps: /MCP: Add Server/ },
  ]) {
    const summary = screen.getByText(brand, { selector: 'summary' });
    const details = summary.closest('details')!;
    expect(summary).toBeVisible();
    expect(details).not.toHaveAttribute('open');
    await user.click(summary);
    expect(details).toHaveAttribute('open');
    expect(within(details).getByText(steps)).toBeVisible();
  }

  await user.click(screen.getByRole('radio', { name: 'Claude' }));
  expect(screen.queryByText(/Gemini/, { selector: 'summary' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Perplexity/, { selector: 'summary' })).not.toBeInTheDocument();
});

it('opens bilingual editing help without account access and keeps it open when switching AI clients', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<AiSetupGuide zh={false} />);
  const summary = screen.getByText('How Do I Change Key, BPM, or Song Order?', { selector: 'summary' });
  expect(summary).toBeVisible();
  expect(summary).toHaveAttribute('id', 'setlist-edit-guide');
  const guide = summary.closest('details')!;
  expect(guide).not.toHaveAttribute('open');

  await user.click(summary);
  expect(guide).toHaveAttribute('open');
  expect(within(guide).getByText(/even if you’re a ChordMaster admin/)).toBeVisible();
  expect(within(guide).getByText('preview_setlist_changes')).toBeVisible();
  expect(within(guide).getByText(/second appearance of Grace.*96 BPM/)).toBeVisible();
  expect(within(guide).getByText(/move Waiting.*add Morning Light.*remove the second appearance/)).toBeVisible();
  expect(within(guide).getByText(/review link first.*Apply setlist changes/)).toBeVisible();
  expect(within(guide).getByText(/Move up.*Move down/)).toBeVisible();

  await user.click(screen.getByRole('radio', { name: 'Codex' }));
  rerender(<AiSetupGuide zh />);
  expect(guide).toHaveAttribute('open');
  expect(screen.getByText('怎麼改 Key、BPM 或調整歌單？')).toBe(summary);
  expect(within(guide).getByText(/同名曲庫可用曲庫 ID 辨認/)).toBeVisible();
  expect(within(guide).getByText(/套用歌單變更/)).toBeVisible();
});

it('scrolls to the editing summary when arriving from its direct link', () => {
  const previousUrl = window.location.href;
  const previousScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value: scroll, configurable: true });
  window.history.replaceState(null, '', '#setlist-edit-guide');

  try {
    render(<AiSetupGuide zh={false} />);
    const summary = screen.getByText('How Do I Change Key, BPM, or Song Order?');
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    expect(scroll.mock.contexts[0]).toBe(summary);
    expect(summary.closest('details')).not.toHaveAttribute('open');
  } finally {
    window.history.replaceState(null, '', previousUrl);
    if (previousScroll) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', previousScroll);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
});

it.each([true, false])('copies the configured Muse prompt and handles blocked clipboard access (zh=%s)', async zh => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '/ai?client=muse');
  render(<AiSetupGuide zh={zh} />);
  expect(screen.getByRole('radio', { name: 'Muse' })).toBeChecked();
  const steps = within(screen.getByRole('region', { name: /Muse/ }));
  const prompt = steps.getByText(/list_setlists/, { selector: 'blockquote' });
  expect(prompt).toHaveTextContent('https://gateway.example.test/mcp');
  expect(prompt).toHaveTextContent(/OAuth.*list_setlists/);
  const button = steps.getByRole('button', { name: zh ? '複製 Muse 提示詞' : 'Copy Muse prompt' });
  await user.click(button);
  expect(await navigator.clipboard.readText()).toBe(prompt.textContent);
  expect(within(button.parentElement!).getByRole('status')).toHaveTextContent(zh ? '已複製' : 'Copied');
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('blocked'));
  await user.click(button);
  expect(within(button.parentElement!).getByRole('status')).toHaveTextContent(zh ? '手動複製' : 'manually');
  expect(window.getSelection()?.toString()).toBe(prompt.textContent);
  write.mockRestore();
  await user.click(steps.getByText(/編排歌單|arrange setlists/, { selector: 'summary' }));
  await user.click(steps.getByRole('button', { name: zh ? '複製提案授權提示詞' : 'Copy proposal prompt' }));
  const proposal = await navigator.clipboard.readText();
  expect(proposal).toContain('https://gateway.example.test/mcp');
  expect(proposal).toContain('chordmaster.read chordmaster.setlist.propose chordmaster.project.propose chordmaster.score.draft');
  expect(proposal).toMatch(/先不要建立提案|without creating any proposals/);
  expect(prompt.textContent).not.toContain('propose');
  await user.click(steps.getByText(/授權連結過期|Expired link/, { selector: 'summary' }));
  expect(steps.getByText(/Invalid or expired consent token/)).toBeVisible();
});
