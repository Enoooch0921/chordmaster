import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SongMetadataPanel from './SongMetadataPanel';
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
  localStorage.removeItem('chordmaster.song-info-section.v1');
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
});
afterEach(() => vi.unstubAllGlobals());

it('stores a valid position without restarting the preview, and rejects stale or failed reports', () => {
  const { container } = mount();
  const play = () => fireEvent.click(band().getByRole('button', { name: '試聽樂團版本' }));
  play();
  const frame = container.querySelector('iframe')!;
  const src = frame.src;
  const button = () => screen.getByRole('button', { name: '用目前位置' });
  const report = (info: unknown, event = 'infoDelivery') => act(() => {
    window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, origin: 'https://www.youtube.com', data: { event, info } }));
  });
  expect(button()).toBeDisabled();
  report({ playerState: 1 });
  expect(button()).toBeDisabled();
  report({ currentTime: 83.7, duration: 240, playerState: 2 });
  fireEvent.click(button());
  expect(change.mock.lastCall?.[0].references).toEqual({ ...original.references,
    band: { ...original.references!.band, url: 'https://youtu.be/00000000001?si=example&t=83' } });
  expect(container.querySelector('iframe')).toBe(frame);
  expect(frame.src).toBe(src);
  expect(band().getByLabelText('起播')).toHaveValue('1:23');
  expect(band().getByRole('link')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=00000000001&t=83s');
  report({ currentTime: NaN });
  expect(button()).toBeDisabled();
  report({ currentTime: 84, playerState: 1 });
  report(153, 'onError');
  expect(button()).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '試聽歌手版本' }));
  expect(button()).toBeDisabled();
  expect(change).toHaveBeenCalledOnce();
  play();
  expect(container.querySelector('iframe')!.src).toContain('start=83');
});

it('uses the video title only for preview and leaves identical recordings independently editable', async () => {
  const title = 'Demo | Key of G | 87 BPM';
  vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ title })));
  const { container } = mount({ ...original, references: { band: original.references!.band } });
  const vocal = within(screen.getByRole('group', { name: '歌手版本' }));
  fireEvent.paste(vocal.getByPlaceholderText('貼上 YouTube 連結'), {
    clipboardData: { getData: () => `分享文字\n${url}。` }
  });
  expect(await vocal.findByText(title)).toBeVisible();
  expect(band().getByText(title)).toBeVisible();
  expect(change).toHaveBeenCalledOnce();
  expect(change.mock.lastCall?.[0].references).toEqual({ band: original.references!.band, vocal: { url } });
  expect(vocal.getByLabelText('BPM')).toHaveValue('');
  expect(vocal.getByRole('button', { name: '未設定' })).toBeVisible();
  expect(vocal.getByLabelText('起播')).toHaveValue('1:15');
  expect(band().getByLabelText('BPM')).toHaveValue('88');
  expect(band().getByRole('button', { name: 'D' })).toBeVisible();
  expect(container.querySelector('input[type="file"], iframe')).toBeNull();
  expect(screen.queryByText(/標題|查詢|音檔|建議|套用|確認調性|確認 BPM/)).toBeNull();
  expect(screen.queryByText(/^(87 BPM|G 大調|88 BPM|D 大調)$/)).toBeNull();
  const input = vocal.getByLabelText('BPM');
  fireEvent.change(input, { target: { value: '92' } });
  fireEvent.blur(input);
  expect(change.mock.lastCall?.[0]).toEqual({ ...original, references: { band: original.references!.band, vocal: { url, bpm: 92 } } });
});

it('keeps manual values when a pasted link is cancelled or replaced and the title cannot load', () => {
  mount();
  const replacement = 'https://youtu.be/00000000003';
  const paste = () => {
    fireEvent.click(band().getByRole('button', { name: '更換連結' }));
    fireEvent.paste(band().getByPlaceholderText('貼上 YouTube 連結'), { clipboardData: { getData: () => `Demo ${replacement}` } });
  };
  paste();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(band().getByRole('button', { name: '取消' }));
  expect(band().getByRole('link')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=00000000001&t=75s');
  paste();
  fireEvent.click(band().getByRole('button', { name: '套用連結' }));
  expect(change.mock.lastCall?.[0].references.band).toEqual({ url: replacement, key: 'D', bpm: 88 });
  expect(band().getByText('YouTube · 00000000003')).toBeVisible();
  expect(band().queryByText(/查詢|重試|未標示|確認 BPM|確認調性/)).toBeNull();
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
  expect(change.mock.lastCall?.[0].references).toEqual({ band: { key: 'D', bpm: 88 }, vocal: original.references!.vocal });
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