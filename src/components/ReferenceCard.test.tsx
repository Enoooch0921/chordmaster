import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SongMetadataPanel from './SongMetadataPanel';
import * as tempo from '../lib/referenceTempo';
import type { Song } from '../types';

const url = 'https://youtu.be/00000000001?si=example&t=75s';
const original: Song = { title: 'Demo', tempo: 120, originalKey: 'C', currentKey: 'C', timeSignature: '4/4', sections: [],
  references: { band: { url, bpm: 88, key: 'D' }, vocal: { url: '00000000002' } } };
const change = vi.fn(), stopToolbar = vi.fn();
function Form({ initial = original }: { initial?: Song }) {
  const [song, setSong] = React.useState(initial);
  return <SongMetadataPanel song={song} language="zh" onChange={next => { change(next); setSong(next); }}
    presentation="popover" onPreviewReference={stopToolbar} deviceLayout="phone" />;
}
const band = () => within(screen.getByRole('group', { name: '樂團版本' }));
const mount = (initial = original) => {
  const view = render(<Form initial={initial} />);
  fireEvent.click(screen.getByRole('tab', { name: '參考音源' }));
  return view;
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
});
afterEach(() => vi.unstubAllGlobals());

it('uses a paste immediately, reports both lookup states and retries without changing the saved link', async () => {
  let release!: (response: Response) => void;
  vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { release = resolve; }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ title: 'Demo | 87 BPM' })));
  mount({ ...original, references: undefined });
  const input = band().getByPlaceholderText('貼上 YouTube 連結');
  input.focus();
  fireEvent.paste(input, { clipboardData: { getData: () => `分享文字\n${url}。` } });
  expect(change.mock.lastCall?.[0].references.band).toEqual({ url });
  expect(band().getByText('查詢 BPM…')).toBeInTheDocument();
  expect(band().getByText('查詢調性…')).toBeInTheDocument();
  expect(band().getByRole('button', { name: '試聽樂團版本' })).toBeVisible();
  await act(async () => release(new Response(null, { status: 503 })));
  expect(band().getByText('無法讀取影片標題')).toBeInTheDocument();
  expect(band().getByText('BPM 無法查詢')).toBeInTheDocument();
  expect(band().getByText('調性無法查詢')).toBeInTheDocument();
  fireEvent.click(band().getByRole('button', { name: '重試' }));
  expect(await band().findByText('87 BPM')).toBeInTheDocument();
  expect(band().getByText('沒有標示調性')).toBeInTheDocument();
  expect(change).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('shows the missing tempo beside a key suggestion and protects a pasted replacement until confirmed', async () => {
  vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ title: 'Demo | 降B調' })));
  mount({ ...original, references: { band: { url } } });
  expect(await band().findByText('Bb 大調')).toBeInTheDocument();
  expect(band().getByText('未標示 BPM')).toBeInTheDocument();
  fireEvent.click(band().getByRole('button', { name: '更換連結' }));
  const input = band().getByPlaceholderText('貼上 YouTube 連結');
  fireEvent.paste(input, { clipboardData: { getData: () => 'Demo https://youtu.be/00000000002' } });
  expect(band().getByText(/已辨識新連結/)).toBeVisible();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(band().getByRole('button', { name: '取消' }));
  expect(band().getByRole('link')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=00000000001&t=75s');
});

function pasteVocal(value: string) {
  const vocal = within(screen.getByRole('group', { name: '歌手版本' }));
  fireEvent.click(vocal.getByRole('button', { name: '清除歌手版本連結' }));
  fireEvent.change(vocal.getByPlaceholderText('貼上 YouTube 連結'), { target: { value } });
  return vocal;
}

it('offers a confirmed segment key without touching BPM, the other recording or song keys', async () => {
  mount();
  const vocal = pasteVocal(url);
  const input = vocal.getByLabelText('BPM');
  fireEvent.change(input, { target: { value: '98' } });
  fireEvent.blur(input);
  expect((await vocal.findByText('D 大調')).parentElement).toHaveTextContent('樂團版本');
  fireEvent.click(vocal.getByRole('button', { name: '套用調性' }));
  expect(change.mock.lastCall?.[0]).toEqual({ ...original, references: { ...original.references, vocal: { url, bpm: 98, key: 'D' } } });
  expect(vocal.queryByRole('button', { name: '套用調性' })).toBeNull();
});

it.each(['major', 'minor'] as const)('only applies a title key that matches the current %s mode', async currentKeyMode => {
  vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ title: 'Demo F# minor 104 BPM' })));
  mount({ ...original, currentKeyMode });
  const vocal = within(screen.getByRole('group', { name: '歌手版本' }));
  expect(await vocal.findByText('F# 小調')).toBeInTheDocument();
  expect(band().queryByText('F# 小調')).toBeNull();
  expect(change).not.toHaveBeenCalled();
  if (currentKeyMode === 'major') {
    expect(vocal.getByText(/無法套用/)).toBeInTheDocument();
    expect(vocal.queryByRole('button', { name: '套用調性' })).toBeNull();
  } else {
    fireEvent.click(vocal.getByRole('button', { name: '套用調性' }));
    expect(change.mock.lastCall?.[0].references.vocal).toEqual({ url: '00000000002', key: 'F#' });
    expect(vocal.getByRole('button', { name: 'F#m' })).toBeInTheDocument();
  }
});

it('accepts key-only audio with no link and preserves the manually set tempo', async () => {
  vi.spyOn(tempo, 'analyzeRecording').mockResolvedValueOnce({ bpm: null, key: { key: 'G', mode: 'major' } });
  mount({ ...original, references: { band: { bpm: 112 } } });
  const picker = band().getByLabelText('樂團版本 音檔測速與調性');
  fireEvent.change(picker, { target: { files: [new File(['test'], 'sample.wav')] } });
  fireEvent.click(await band().findByRole('button', { name: '套用調性' }));
  expect(change.mock.lastCall?.[0].references).toEqual({ band: { bpm: 112, key: 'G' } });
});

it('looks up another version by ID and start, labels the source, and only saves after applying', async () => {
  mount();
  const vocal = pasteVocal('https://www.youtube.com/watch?v=00000000001&start=75');
  const suggestion = await vocal.findByText('88 BPM');
  expect(suggestion.parentElement).toHaveTextContent('樂團版本');
  expect(vocal.getByLabelText('BPM')).toHaveValue('');
  expect(change.mock.lastCall?.[0].references.vocal.bpm).toBeUndefined();
  fireEvent.click(vocal.getByRole('button', { name: '套用' }));
  expect(change.mock.lastCall?.[0].references.vocal.bpm).toBe(88);
  expect(change.mock.lastCall?.[0].tempo).toBe(120);
  expect(change.mock.lastCall?.[0].references.band).toEqual(original.references!.band);
});

it('withholds a suggestion when a title and a matching version disagree', async () => {
  vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ title: 'Demo 83 BPM' })));
  mount();
  const vocal = pasteVocal(url);
  expect(await vocal.findByText(/速度資料不一致/)).toBeInTheDocument();
  expect(vocal.queryByRole('button', { name: '套用' })).toBeNull();
  expect(vocal.getByLabelText('BPM')).toHaveValue('');
});

it('does not reuse a preserved number for a new start or replacement until confirmed', async () => {
  vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ title: 'Demo' })));
  mount();
  const vocal = pasteVocal('00000000001');
  expect(await vocal.findByText(/10–15 秒音檔/)).toBeInTheDocument();
  expect(vocal.queryByText('120 BPM')).toBeNull();
  fireEvent.click(band().getByRole('button', { name: '起播歸零' }));
  expect(change.mock.lastCall?.[0].references.band.bpmUnconfirmed).toBe(true);
  expect(vocal.queryByText('88 BPM')).toBeNull();
  fireEvent.click(band().getByRole('button', { name: '確認 BPM' }));
  expect(await vocal.findByText('88 BPM')).toBeInTheDocument();
  fireEvent.click(band().getByRole('button', { name: '清除樂團版本連結' }));
  fireEvent.change(band().getByPlaceholderText('貼上 YouTube 連結'), { target: { value: '00000000002' } });
  pasteVocal('00000000002');
  expect(await vocal.findByText(/未標示 BPM/)).toBeInTheDocument();
  expect(band().getByLabelText('BPM')).toHaveValue('88');
  fireEvent.change(band().getByLabelText('BPM'), { target: { value: '94' } });
  fireEvent.blur(band().getByLabelText('BPM'));
  expect(await vocal.findByText('94 BPM')).toBeInTheDocument();
});

it('offers a unique title BPM without making additional requests or overwriting manual values', async () => {
  vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ title: 'Demo 4K (83 BPM)' })));
  mount();
  expect(await band().findByText('83 BPM')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(change).not.toHaveBeenCalled();
  expect(band().getByLabelText('BPM')).toHaveValue('88');
  fireEvent.click(band().getByRole('button', { name: '取代 BPM' }));
  expect(change.mock.lastCall?.[0].references.band).toEqual({ url, key: 'D', bpm: 83 });
  expect(change.mock.lastCall?.[0].references.vocal).toEqual(original.references!.vocal);
});

it('ignores obsolete estimates, applies only the selected speed and keeps BPM on later link entry', async () => {
  let finish!: (value: tempo.RecordingAnalysis) => void;
  vi.spyOn(tempo, 'analyzeRecording').mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce({ bpm: 160, key: null });
  mount();
  const vocal = within(screen.getByRole('group', { name: '歌手版本' }));
  fireEvent.click(vocal.getByRole('button', {name: '清除歌手版本連結'}));
  const input = vocal.getByLabelText('歌手版本 音檔測速與調性');
  const file = new File(['test'], 'sample.wav', { type: 'audio/wav' });
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.drop(input.parentElement!, { dataTransfer: { files: [file] } });
  expect(await vocal.findByText('160 BPM')).toBeInTheDocument();
  await act(async () => finish({ bpm: 110, key: { key: 'G', mode: 'major' } }));
  expect(vocal.queryByText('G 大調')).toBeNull();
  expect(vocal.queryByText('110 BPM')).toBeNull();
  expect(vocal.getByLabelText('BPM')).toHaveValue('');
  fireEvent.click(vocal.getByRole('button', { name: '½×' }));
  fireEvent.click(vocal.getByRole('button', { name: '套用' }));
  fireEvent.change(vocal.getByPlaceholderText('貼上 YouTube 連結'), { target: { value: url } });
  expect(change.mock.lastCall?.[0].references.vocal).toEqual({ url, bpm: 80 });
  expect(change.mock.lastCall?.[0].references.band).toEqual(original.references!.band);
});

it('does not overwrite a valid link with a malformed replacement or invalid start', () => {
  mount();
  expect(band().queryByPlaceholderText('貼上 YouTube 連結')).toBeNull();
  const time = band().getByLabelText('起播');
  expect(time).toHaveValue('1:15');
  fireEvent.change(time, { target: { value: '1:72' } });
  fireEvent.blur(time);
  expect(band().getByRole('alert')).toHaveTextContent('秒數');
  expect(change).not.toHaveBeenCalled();
  fireEvent.change(time, { target: { value: '2:05' } });
  fireEvent.blur(time);
  expect(change.mock.lastCall?.[0].references.band.url).toBe('https://youtu.be/00000000001?si=example&t=125');
  fireEvent.click(band().getByRole('button', { name: '起播歸零' }));
  expect(change.mock.lastCall?.[0].references.band.url).toBe('https://youtu.be/00000000001?si=example');
  fireEvent.click(band().getByRole('button', { name: '更換連結' }));
  const input = band().getByPlaceholderText('貼上 YouTube 連結');
  fireEvent.change(input, { target: { value: 'https://www.youtube.com.invalid/watch?v=00000000003' } });
  expect(band().getByRole('button', { name: '套用連結' })).toBeDisabled();
  expect(change).toHaveBeenCalledTimes(2);
  fireEvent.change(input, { target: { value: 'https://youtube.com/shorts/00000000003?t=50' } });
  fireEvent.click(band().getByRole('button', { name: '套用連結' }));
  expect(band().getByLabelText('起播')).toHaveValue('0:50');
  fireEvent.click(band().getByRole('button', { name: '清除樂團版本連結' }));
  expect(change.mock.lastCall?.[0].references).toEqual({ band: { key: 'D', keyUnconfirmed: true, bpm: 88, bpmUnconfirmed: true }, vocal: original.references!.vocal });
});

it('loads one official embed only by request, handles WebView errors and stops on switching or closing', () => {
  const { container, unmount } = mount();
  expect(container.querySelector('iframe')).toBeNull();
  expect(fetch).toHaveBeenCalledWith(expect.not.stringContaining('si%3Dexample'), expect.objectContaining({ credentials: 'omit' }));
  fireEvent.click(band().getByRole('button', { name: '試聽樂團版本' }));
  expect(stopToolbar).toHaveBeenCalledOnce();
  const frame = container.querySelector('iframe')!;
  expect(frame.src).toContain('https://www.youtube.com/embed/00000000001?');
  expect(frame.src).toContain('start=75');
  act(() => { window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, origin: 'https://www.youtube.com', data: { event: 'onError', info: 153 } })); });
  expect(screen.getByRole('status')).toHaveTextContent('無法嵌入');
  expect(band().getByRole('link')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=00000000001&t=75s');
  fireEvent.click(screen.getByRole('button', { name: '試聽歌手版本' }));
  expect(frame.isConnected).toBe(false);
  expect(container.querySelectorAll('iframe')).toHaveLength(1);
  fireEvent.click(screen.getByRole('tab', { name: '歌曲資料' }));
  fireEvent.click(screen.getByRole('tab', { name: '參考音源' }));
  expect(container.querySelector('iframe')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '試聽歌手版本' }));
  unmount();
  expect(document.querySelector('iframe')).toBeNull();
});