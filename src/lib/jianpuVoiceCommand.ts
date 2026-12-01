import type { JianpuVoice, Song } from '../types';
import { matchingNotationVoice } from '../utils/matchingNotationVoice';
import { findSongBar, getEffectiveTimeSignatureForBar, type SongBarIdentity } from './songEditing';

/** Preserve the two endpoints of a slur while editing an additional voice. */
export function projectJianpuVoiceRun(song: Song, target: SongBarIdentity, voiceId: string) {
  const located = findSongBar(song, target);
  const selected = located?.bar.riffVoices?.find(v => v.id === voiceId);
  if (!located || !selected) return null;
  const { section, sectionIndex, barIndex } = located;
  const voices = new Map<number, JianpuVoice>([[barIndex, selected]]);
  for (const direction of [-1, 1]) {
    let voice = selected;
    for (let i = barIndex + direction; section.bars[i]; i += direction) {
      const next = matchingNotationVoice(section.bars[i].riffVoices, voice, section.bars[i - direction].riffVoices ?? []);
      if (!next) break;
      voices.set(i, next);
      voice = next;
    }
  }
  const indexes = [...voices.keys()].sort((a, b) => a - b);
  const bars = indexes.map((i, offset) => ({
    ...section.bars[i], riff: voices.get(i)!.riff,
    timeSignature: offset === 0 ? getEffectiveTimeSignatureForBar(song, section.bars[i]) : section.bars[i].timeSignature
  }));
  const projected: Song = { ...song, sections: [{ ...section, bars }] };
  return {
    song: projected,
    voiceIdAt: (barId: string) => voices.get(section.bars.findIndex(b => b.id === barId))?.id,
    apply(edited: Song): Song {
      if (edited === projected) return song;
      const nextBars = [...section.bars];
      let changed = false;
      indexes.forEach((i, offset) => {
        const voice = voices.get(i)!;
        const riff = edited.sections[0].bars[offset].riff ?? '';
        if (riff === voice.riff) return;
        changed = true;
        const bar = section.bars[i];
        nextBars[i] = { ...bar, riffVoices: bar.riffVoices!.map(v => v.id === voice.id ? { ...v, riff } : v) };
      });
      if (!changed) return song;
      const sections = [...song.sections];
      sections[sectionIndex] = { ...section, bars: nextBars };
      return { ...song, sections };
    }
  };
}
