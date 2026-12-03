import { afterEach, expect, it, vi } from 'vitest';
import { MediaMetronome, renderClickLoop, renderClickPcm } from './mediaMetronome';
import type { ClickSamples, MetronomeConfig } from './metronome';
const config: MetronomeConfig = { sound: 'ableton-classic', bpm: 120, beats: 4, subdivision: 1, volume: 1, accent: 1, regular: .5, subdivisions: .25, muted: false };
const buffer = { duration: .002, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([1, 1, 1, 1]) } as unknown as AudioBuffer;
const samples: ClickSamples = { regular: buffer, accent: buffer };
function setup() {
  const media = { src: '', loop: false, preload: '', currentTime: 0, paused: true, ended: false, onpause: null, onerror: null,
    setAttribute: vi.fn(), removeAttribute: vi.fn(), load: vi.fn(),
    play: vi.fn(async () => { media.paused = false; }), pause: vi.fn(() => { media.paused = true; }) };
  const sources: any[] = [];
  const context = { currentTime: 0, state: 'running', destination: {}, onstatechange: null,
    resume: vi.fn(async () => {}), suspend: vi.fn(async () => {}), close: vi.fn(async () => {}),
    createBuffer: vi.fn((_channels: number, frames: number, rate: number) => ({ duration: frames / rate, copyToChannel: vi.fn() })),
    createBufferSource: vi.fn(() => { const source = { buffer: null, loop: false, loopStart: 0, loopEnd: 0, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null }; sources.push(source); return source; }),
  };
  const decoder = context as unknown as AudioContext;
  const load = vi.fn(async () => samples), interrupted = vi.fn();
  const createContext = vi.fn(() => decoder);
  const engine = new MediaMetronome(interrupted, () => media as unknown as HTMLAudioElement, createContext, load);
  let id = 0;
  if (!URL.createObjectURL) URL.createObjectURL = () => '';
  if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {};
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:click-${++id}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  return { media, decoder, context, sources, load, engine, interrupted, createContext };
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
it('prepares without claiming the audio session, and releases playback focus after a short stopped grace period', async () => {
  vi.useFakeTimers();
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession: session });
  const { engine, media, context, sources } = setup();
  await engine.prepare();
  expect(session.type).toBe('auto');
  expect(media.play).not.toHaveBeenCalled();
  expect(sources).toHaveLength(0);
  await engine.start(config);
  expect(session.type).toBe('playback');
  expect(media.play).toHaveBeenCalledOnce();
  engine.stop();
  expect(engine.playing).toBe(false);
  expect(sources[0].stop).toHaveBeenCalled();
  expect(context.suspend).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1500);
  expect(session.type).toBe('auto');
  expect(context.suspend).toHaveBeenCalledOnce();
  expect(media.paused).toBe(true);
  await engine.start(config);
  expect(session.type).toBe('playback');
  expect(engine.playing).toBe(true);
  engine.dispose();
  expect(session.type).toBe('auto');
});
it.each([0, 100, 750, 1400])('restarts from beat one after a %i ms stop without reopening audio or rebuilding the loop', async gap => {
  vi.useFakeTimers();
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession: session });
  const { engine, context, media, sources, load, createContext } = setup();
  await engine.start(config);
  for (let index = 0; index < 3; index++) {
    const previous = sources.at(-1);
    engine.stop();
    expect(previous.stop).toHaveBeenCalledWith();
    expect(engine.playing).toBe(false);
    expect(engine.getBeat()).toBe(-1);
    await vi.advanceTimersByTimeAsync(gap);
    context.currentTime += .8;
    const restart = engine.start({ ...config });
    expect(sources).toHaveLength(index + 2); // Schedule before the caller can render or await.
    expect(sources.at(-1).start).toHaveBeenCalledWith(context.currentTime + .015, 0);
    expect(await restart).toBe(true);
  }
  // A cancelled idle callback must not suspend the newly playing loop later.
  await vi.advanceTimersByTimeAsync(2000);
  expect(engine.playing).toBe(true);
  expect(session.type).toBe('playback');
  expect(context.suspend).not.toHaveBeenCalled();
  expect(context.resume).toHaveBeenCalledOnce();
  expect(media.pause).not.toHaveBeenCalled();
  expect(media.play).toHaveBeenCalledOnce();
  expect(context.createBuffer).toHaveBeenCalledOnce();
  expect(createContext).toHaveBeenCalledOnce();
  expect(load).toHaveBeenCalledOnce();
  engine.dispose();
  expect(media.paused).toBe(true);
  expect(session.type).toBe('auto');
});
it('renders changed settings during a quick restart and releases a stopped engine on disposal immediately', async () => {
  vi.useFakeTimers();
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession: session });
  const { engine, context, media, sources } = setup();
  await engine.start(config);
  engine.stop();
  await engine.start({ ...config, bpm: 60, beats: 3 });
  expect(sources[1].loopEnd).toBe(3);
  expect(context.createBuffer).toHaveBeenCalledTimes(2);
  engine.stop();
  engine.dispose();
  expect(media.paused).toBe(true);
  expect(session.type).toBe('auto');
  const suspends = context.suspend.mock.calls.length;
  await vi.advanceTimersByTimeAsync(2000);
  expect(context.suspend).toHaveBeenCalledTimes(suspends);
  expect(context.close).toHaveBeenCalledOnce();
});
it.each(['idle', 'interrupted'])('resumes audio normally after a stopped context becomes %s', async reason => {
  vi.useFakeTimers();
  const { engine, context, media, sources } = setup();
  context.suspend.mockImplementation(async () => { context.state = 'suspended'; });
  context.resume.mockImplementation(async () => { context.state = 'running'; });
  await engine.start(config);
  engine.stop();
  if (reason === 'idle') await vi.advanceTimersByTimeAsync(1500);
  else context.state = 'suspended';
  expect(context.state).toBe('suspended');
  expect(await engine.start(config)).toBe(true);
  expect(context.resume).toHaveBeenCalledTimes(2);
  expect(media.play).toHaveBeenCalledTimes(2);
  expect(sources).toHaveLength(2);
  expect(context.createBuffer).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2000);
  expect(engine.playing).toBe(true);
  engine.dispose();
});
it('keeps the newest rapid restart when a cancelled sound load finishes later', async () => {
  vi.useFakeTimers();
  const { engine, context, sources, load } = setup();
  await engine.start(config);
  engine.stop();
  let finish!: (value: ClickSamples) => void;
  load.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pending = engine.start({ ...config, sound: 'drive' });
  engine.stop();
  expect(await engine.start(config)).toBe(true);
  finish(samples);
  expect(await pending).toBe(false);
  await vi.advanceTimersByTimeAsync(2000);
  expect(sources).toHaveLength(2);
  expect(sources[1].stop).not.toHaveBeenCalled();
  expect(context.suspend).not.toHaveBeenCalled();
  expect(context.resume).toHaveBeenCalledOnce();
  expect(engine.playing).toBe(true);
  engine.dispose();
});
it('releases audio focus after a failed start and preserves a later session owner', async () => {
  vi.useFakeTimers();
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession: session });
  const { engine, load, context } = setup();
  load.mockRejectedValueOnce(new Error('offline'));
  await expect(engine.start(config)).rejects.toThrow('offline');
  expect(session.type).toBe('auto');
  expect(context.suspend).toHaveBeenCalledOnce();
  await engine.start(config);
  session.type = 'play-and-record';
  engine.stop();
  await vi.advanceTimersByTimeAsync(1500);
  expect(session.type).toBe('play-and-record');
  engine.dispose();
});
it('renders the correct duration, beat strengths, subdivision and mute into a WAV', async () => {
  // jsdom Blob does not expose arrayBuffer; capture Blob parts directly.
  let bytes: ArrayBuffer;
  const BlobOriginal = globalThis.Blob;
  vi.stubGlobal('Blob', class { constructor(parts: ArrayBuffer[]) { bytes = parts[0]; } });
  try {
    renderClickLoop({ ...config, subdivision: 2, beatLevels: [3, 0, 2, 2] }, samples);
    let wave = new DataView(bytes!);
    expect(wave.getUint32(24, true)).toBe(48000);
    expect(wave.getUint32(40, true)).toBe(192000); // 2 seconds, mono PCM16.
    const sample = (seconds: number) => wave.getInt16(44 + Math.round(seconds * 48000) * 2, true);
    expect(sample(0)).toBe(32767); expect(sample(.25)).toBe(8192);
    expect(sample(.5)).toBe(0); expect(sample(.75)).toBe(0);
    expect(sample(1)).toBe(16384); expect(sample(1.5)).toBe(16384);
    renderClickLoop({ ...config, muted: true }, samples); wave = new DataView(bytes!);
    expect(sample(0)).toBe(0);
  } finally { vi.stubGlobal('Blob', BlobOriginal); }
});
it('uses a native gapless audio buffer loop and follows the audio clock without timers', async () => {
  const { media, engine, context, sources } = setup();
  const timer = vi.spyOn(globalThis, 'setInterval');
  expect(await engine.start(config)).toBe(true);
  expect(sources[0].loop).toBe(true); expect(sources[0].loopEnd).toBe(2);
  expect(sources[0].start).toHaveBeenCalledWith(.015, 0);
  expect(timer).not.toHaveBeenCalled();
  context.currentTime = 1.115; expect(engine.getBeat()).toBe(2);
  expect(engine.playing).toBe(true);
  engine.stop(); expect(sources[0].stop).toHaveBeenCalledWith(); expect(engine.getBeat()).toBe(-1);
  engine.dispose(); expect(media.paused).toBe(true);
});
it('keeps the previous loop running when a replacement fails, then retries', async () => {
  const { sources, engine, load } = setup();
  await engine.start(config); const source = sources[0];
  load.mockRejectedValueOnce(new Error('offline'));
  expect(await engine.start({ ...config, sound: 'drive' })).toBe(false);
  expect(source.stop).not.toHaveBeenCalled(); expect(engine.playing).toBe(true);
  expect(await engine.start({ ...config, sound: 'drive' })).toBe(true);
  expect(sources).toHaveLength(2); expect(source.stop).toHaveBeenCalledWith(.015);
  engine.dispose();
});
it('does not play a pending loop after stopping or a newer song selection', async () => {
  const { engine, load, media } = setup();
  let resolve!: (value: ClickSamples) => void;
  load.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  const pending = engine.start(config); engine.stop(); resolve(samples);
  expect(await pending).toBe(false); expect(media.paused).toBe(true);
  expect(await engine.start({ ...config, bpm: 140 })).toBe(true);
  engine.dispose(); expect(media.paused).toBe(true);
  expect(URL.revokeObjectURL).toHaveBeenCalled();
});
it('only replaces a loop for actual configuration changes, preserving beat phase', async () => {
  const { engine, context, sources } = setup();
  await engine.start(config);
  context.currentTime = .75; engine.update({ ...config }); expect(sources).toHaveLength(1);
  engine.update({ ...config, bpm: 60 });
  await vi.waitFor(() => expect(sources).toHaveLength(2));
  expect(sources[1].start).toHaveBeenCalledWith(.765, 1.5);
  expect(sources[0].stop).toHaveBeenCalledWith(.765);
  expect(engine.playing).toBe(true); engine.dispose();
});
it('reconnects a running context after foregrounding and retains playback audio focus', async () => {
  vi.useFakeTimers();
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession: session });
  const { engine, context, sources, media, createContext, load } = setup();
  await engine.start(config);
  context.currentTime = .75;
  context.resume.mockImplementation(async () => {
    expect(session.type).toBe('playback');
    setTimeout(() => { context.currentTime += .1; }, 40);
  });
  const recovery = engine.recover(config);
  await vi.advanceTimersByTimeAsync(200);
  expect(await recovery).toBe(true);
  expect(context.suspend).toHaveBeenCalledOnce();
  expect(sources).toHaveLength(2); expect(sources[1].start.mock.calls[0][1]).toBeGreaterThan(0);
  expect(media.play).toHaveBeenCalledOnce();
  engine.stop(); await engine.start(config);
  expect(createContext).toHaveBeenCalledTimes(2); expect(load).toHaveBeenCalledOnce();
  engine.dispose();
});
it.each(['frozen', 'hung-resume'])('replaces a %s native context instead of accepting silent playback', async failure => {
  vi.useFakeTimers();
  const { engine, context, createContext, sources } = setup();
  await engine.start(config);
  if (failure === 'hung-resume') context.resume.mockImplementation(() => new Promise<void>(() => {}));
  const replacement = { ...context, currentTime: 0, resume: vi.fn(async () => { setTimeout(() => { replacement.currentTime += .1; }, 40); }) };
  createContext.mockReturnValue(replacement as unknown as AudioContext);
  const recovery = engine.recover(config);
  await vi.advanceTimersByTimeAsync(2000);
  expect(await recovery).toBe(true);
  expect(context.close).toHaveBeenCalledOnce(); expect(createContext).toHaveBeenCalledTimes(2);
  expect(sources).toHaveLength(2); expect(engine.playing).toBe(true);
  engine.dispose();
});
it('cancels foreground recovery when manually stopped and cannot resurrect the old song', async () => {
  const { engine, context, sources } = setup();
  await engine.start(config);
  let resume!: () => void;
  context.resume.mockImplementationOnce(() => new Promise<void>(done => { resume = done; }));
  const recovery = engine.recover(config);
  await Promise.resolve(); await Promise.resolve();
  engine.stop(); resume();
  expect(await recovery).toBe(false); expect(sources).toHaveLength(1); expect(engine.playing).toBe(false);
  engine.dispose();
});

it.each([72, 110, 120, 128, 137, 180])('keeps last-to-first PCM tick spacing equal at %i BPM', bpm => {
  const pcm = renderClickPcm({ ...config, bpm, beatLevels: [3, 3, 3, 3], regular: 1 }, samples);
  const onsets: number[] = [];
  for (let index = 0; index < pcm.length; index++) if (pcm[index] > .9 && (index === 0 || pcm[index - 1] <= .9)) onsets.push(index);
  expect(onsets).toHaveLength(4);
  const interval = 48000 * 60 / bpm;
  const acrossBoundary = pcm.length - onsets[3] + onsets[0];
  expect(Math.abs(acrossBoundary - interval)).toBeLessThanOrEqual(1);
  expect(Math.abs(onsets[1] - onsets[0] - acrossBoundary)).toBeLessThanOrEqual(1);
});


it('aligns the visual beat to output time without moving the native audio schedule', async () => {
  const { engine, context, sources } = setup();
  await engine.start(config);
  context.currentTime = 0.55; // Rendering has crossed beat two; output has not.
  const outputTimestamp = vi.fn(() => ({ contextTime: 0.45, performanceTime: 1000 }));
  Object.assign(context, { getOutputTimestamp: outputTimestamp });
  vi.spyOn(performance, 'now').mockReturnValue(1020);
  expect(engine.getBeat()).toBe(0);
  vi.mocked(performance.now).mockReturnValue(1080);
  expect(engine.getBeat()).toBe(1);
  expect(sources).toHaveLength(1); expect(sources[0].start).toHaveBeenCalledOnce();
  expect(sources[0].stop).not.toHaveBeenCalled();
  engine.dispose();
});

it.each(['throws', 'invalid', 'unavailable'] as const)('keeps the visual clock usable when output timestamps are %s', async mode => {
  const { engine, context } = setup();
  await engine.start(config);
  context.currentTime = 1.115;
  Object.assign(context, { getOutputTimestamp: mode === 'unavailable' ? undefined : mode === 'throws'
    ? () => { throw new Error('unsupported'); } : () => ({ contextTime: NaN, performanceTime: 0 }) });
  expect(engine.getBeat()).toBe(2);
  engine.dispose();
});

it('keeps native looping through missed display reads and derives the current beat after a long stall', async () => {
  const { engine, context, sources, load } = setup();
  await engine.start(config);
  context.currentTime = .115; expect(engine.getBeat()).toBe(0);
  context.currentTime = 9.615; // Four measures plus three beats have passed.
  expect(engine.getBeat()).toBe(3);
  expect(engine.playing).toBe(true); expect(sources).toHaveLength(1);
  expect(sources[0].loop).toBe(true); expect(sources[0].stop).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledOnce();
  engine.dispose();
});


it('keeps visual beat phase on the actual rounded PCM loop over ten thousand measures', async () => {
  const { engine, context, sources } = setup();
  const bpm = 137;
  await engine.start({ ...config, bpm });
  const duration = sources[0].buffer.duration;
  context.currentTime = .015 + duration * 10000 + 60 / bpm * .9;
  expect(engine.getBeat()).toBe(0);
  context.currentTime = .015 + duration * 10000 + Math.round(60 / bpm * 48000) / 48000 + .0001;
  expect(engine.getBeat()).toBe(1);
  expect(sources).toHaveLength(1); expect(sources[0].stop).not.toHaveBeenCalled();
  engine.dispose();
});

it('hands off a playing song at beat one without suspending audio or reopening the media helper', async () => {
  const { engine, context, media, sources, load } = setup();
  await engine.start(config);
  context.currentTime = .8;
  await engine.start({ ...config, bpm: 148, beats: 3 });
  expect(context.suspend).not.toHaveBeenCalled();
  expect(context.resume).toHaveBeenCalledOnce();
  expect(media.pause).not.toHaveBeenCalled();
  expect(media.play).toHaveBeenCalledOnce();
  expect(load).toHaveBeenCalledOnce();
  expect(sources).toHaveLength(2);
  const handoff = sources[1].start.mock.calls[0][0];
  expect(handoff).toBeGreaterThanOrEqual(context.currentTime);
  expect(handoff - context.currentTime).toBeLessThan(.05);
  expect(sources[1].start).toHaveBeenCalledWith(handoff, 0);
  expect(sources[0].stop).toHaveBeenCalledWith(handoff);
  expect(engine.playing).toBe(true);
  engine.dispose();
});
