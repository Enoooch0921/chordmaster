import { expect, it } from 'vitest';
import { getYouTubeEmbedUrl, getYouTubeWatchUrl, parseReferenceTime, parseYouTubeReference, withReferenceStart, youtubeShareInput } from './referenceUtils';

const videoId = 'AbCdEf12_-3';
it.each([`分享文字\nhttps://youtu.be/${videoId}?si=abc&t=1m15s`, `影片：https://music.youtube.com/watch?v=${videoId}&start=75。`,
  `分享「https://youtube.com/live/${videoId}#t=75」`, `分享 (https://m.youtube.com/shorts/${videoId}?t=75s)`,
  `Demo https://www.youtube.com/watch?v=${videoId}&t=75s - YouTube`])('extracts a single shared link from %s', text => {
  expect(parseYouTubeReference(youtubeShareInput(text))).toEqual({ videoId, start: 75 });
});
it.each([`https://bad.invalid/?url=https://youtu.be/${videoId}`, `https://evil.youtube.com/watch?v=${videoId}`,
  `分享 https://youtu.be/${videoId}extra`, `https://youtu.be/${videoId} https://youtu.be/00000000001`,
  `分享 https://youtube.com.evil.invalid/watch?v=${videoId}`])('does not accept disguised or ambiguous shares %s', text => {
  expect(parseYouTubeReference(youtubeShareInput(text))).toBeNull();
});
it.each([
  [videoId, 0], [`https://www.youtube.com/watch?v=${videoId}&t=1h2m3s`, 3723],
  [`https://youtu.be/${videoId}?si=example&t=75s`, 75], [`youtube.com/shorts/${videoId}#t=2m`, 120],
  [`https://m.youtube.com/live/${videoId}?start=45`, 45], [`https://music.youtube.com/watch?time_continue=55&v=${videoId}`, 55],
  [`https://www.youtube-nocookie.com/embed/${videoId}?start=43`, 43]
] as const)('parses only the video and time of %s', (url, start) => {
  expect(parseYouTubeReference(url)).toEqual({ videoId, start });
});

it.each(['https://youtube.com.evil.invalid', 'http://notyoutube.com', 'https://youtube.com@evil.invalid',
  'https://evil.invalid@youtube.com', 'javascript:alert(1)', 'https://www.youtube.com:8080', 'file://youtube.com'])('rejects %s', host => {
  expect(parseYouTubeReference(`${host}/watch?v=${videoId}`)).toBeNull();
});

it('edits only the timestamp and does not leak tracking or playlist parameters to the player', () => {
  const url = `https://youtu.be/${videoId}?si=abc&list=PL123&t=1m#t=30`;
  expect(withReferenceStart(url, 60)).toBe(url);
  const next = withReferenceStart(url, 94);
  expect(next).toBe(`https://youtu.be/${videoId}?si=abc&list=PL123&t=94`);
  expect(withReferenceStart(next, 0)).toBe(`https://youtu.be/${videoId}?si=abc&list=PL123`);
  expect(parseYouTubeReference(withReferenceStart(videoId, 91))?.start).toBe(91);
  expect(getYouTubeWatchUrl(videoId, 94)).toBe(`https://www.youtube.com/watch?v=${videoId}&t=94s`);
  expect(getYouTubeEmbedUrl(videoId, 94)).toContain('start=94');
  expect(getYouTubeEmbedUrl(videoId)).not.toContain('autoplay');
});

it('supports seconds and clock input while rejecting malformed times', () => {
  expect(parseReferenceTime('90')).toBe(90);
  expect(parseReferenceTime('1:30')).toBe(90);
  expect(parseReferenceTime('1:02:03')).toBe(3723);
  for (const value of ['', '-3', '1:60', '2:3', '1.5', 'invalid', '4294967296']) expect(parseReferenceTime(value)).toBeNull();
  expect(parseYouTubeReference(`youtu.be/${videoId}?t=oops`)?.start).toBeNull();
});