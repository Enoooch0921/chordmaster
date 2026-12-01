import type { Song } from '../types';
import { matchingNotationVoice } from '../utils/matchingNotationVoice';
import { applyRhythmEdit, type RhythmCursor, type RhythmEditAction, type RhythmEditResult } from './rhythmEditing';
import { adjacentSongBar, findSongBar, getEffectiveTimeSignatureForBar, updateBarById, type SongBarIdentity } from './songEditing';

/** Edit one lane and its ties without projecting changes onto another instrument. */
export function applyRhythmVoiceCommand(
  song: Song, target: SongBarIdentity, voiceId: string, cursor: RhythmCursor, action: RhythmEditAction
): RhythmEditResult {
  const current = findSongBar(song, target);
  const voices = current?.bar.rhythmVoices ?? [];
  const source = voices.find(voice => voice.id === voiceId);
  if (!current || !source) return { song, cursor, changed: false, error: '找不到要編輯的節奏聲部。' };
  const neighbors = [adjacentSongBar(song, current, -1), current, adjacentSongBar(song, current, 1)];
  const positions = neighbors.flatMap((located, index) => located ? [{
    located,
    id: String(index),
    voice: matchingNotationVoice(located.bar.rhythmVoices, source, voices)
  }] : []);
  const projected = { ...song, sections: [{ id: 'voice', title: current.section.title,
    bars: positions.map(({ id, located, voice }) => ({
      id, chords: [], rhythm: voice?.rhythm, timeSignature: getEffectiveTimeSignatureForBar(song, located.bar)
    })) }] };
  const command = applyRhythmEdit(projected, { sectionId: 'voice', barId: '1' }, cursor, action);
  let draft = song;
  if (command.changed) {
    positions.forEach(({ located, voice }, index) => {
      const rhythm = command.song.sections[0].bars[index].rhythm ?? '';
      if (!voice || voice.rhythm === rhythm || !located.bar.id || !located.section.id) return;
      draft = updateBarById(draft, { sectionId: located.section.id, barId: located.bar.id }, bar => ({
        ...bar, rhythmVoices: bar.rhythmVoices?.map(item => item.id === voice.id ? { ...item, rhythm } : item)
      }));
    });
  }
  return { ...command, song: draft, changed: draft !== song };
}
