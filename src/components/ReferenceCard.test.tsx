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
function Form() {
  const [song, setSong] = React.useState(original);
  return <SongMetadataPanel song={song} language="zh" onChange={next => { change(next); setSong(next); }}
    presentation="popover" onPreviewReference={stopToolbar} deviceLayout="phone" />;
}
const band = () => within(screen.getByRole('group', { name: '樂團版本' }));
const mount = () => {
  const view = render(<Form />);
  fireEvent.click(screen.getByRole('tab', { name: '參考音源' }));
  return view;
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
});
afterEach(() => vi.unstubAllGlobals());

function pasteVocal(value: string) {
  const vocal = within(screen.getByRole('group', { name: '歌手版本' }));
  fireEvent.click(vocal.getByRole('button', { name: '清除歌手版本連結' }));
  fireEvent.change(vocal.getByPlaceholderText('貼上 YouTube 連結'), { target: { value } });
  return vocal;
}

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
  expect(await vocal.findByText(/沒有可用速度/)).toBeInTheDocument();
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
  let finish!: (bpm: number) => void;
  vi.spyOn(tempo, 'analyzeRecording').mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(160);
  mount();
  const vocal = within(screen.getByRole('group', { name: '歌手版本' }));
  fireEvent.click(vocal.getByRole('button', {name: '清除歌手版本連結'}));
  const input = vocal.getByLabelText('歌手版本 選擇音檔測速');
  const file = new File(['test'], 'sample.wav', { type: 'audio/wav' });
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.drop(input.parentElement!, { dataTransfer: { files: [file] } });
  expect(await vocal.findByText('160 BPM')).toBeInTheDocument();
  await act(async () => finish(110));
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
  expect(change.mock.lastCall?.[0].references).toEqual({ band: { key: 'D', bpm: 88, bpmUnconfirmed: true }, vocal: original.references!.vocal });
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