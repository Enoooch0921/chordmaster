import type { AppLanguage, Bar, Song } from '../types';
import { isClosedBar } from './closedBar';
import { visibleJianpuVoices } from './jianpuVoices';
import { findJianpuNoteRanges, findJianpuPlaceholderRanges } from './jianpuUtils';
import { visibleRhythmVoices } from './rhythmVoices';
import { hasUnmeteredChords } from './unmeteredChords';

type VoiceMode = 'rhythm' | 'jianpu';
type BarPosition = { sectionIndex: number; barIndex: number };

export function hasVisiblePrimaryRiff(notation: string | undefined) {
  const trimmed = notation?.trim();
  return Boolean(trimmed && (trimmed === '-' || findJianpuNoteRanges(trimmed).length || findJianpuPlaceholderRanges(trimmed).length));
}

/** Choose before pagination; repeated sections can share bar IDs and objects. */
export function primaryVoiceLabels(song: Song, language: AppLanguage) {
  const first: Partial<Record<VoiceMode, BarPosition>> = {};
  const pickup = song.pickup;
  if (pickup?.riff && /[^|\s]/.test(pickup.riff) && visibleJianpuVoices(pickup.riffVoices).length) {
    first.jianpu = { sectionIndex: -1, barIndex: 0 };
  }
  for (const [sectionIndex, section] of song.sections.entries()) {
    for (const [barIndex, bar] of section.bars.entries()) {
      if (first.rhythm && first.jianpu) break;
      if (isClosedBar(bar) || hasUnmeteredChords(bar)) continue;
      if (!first.rhythm && bar.rhythm?.trim() && visibleRhythmVoices(bar.rhythmVoices).length) {
        first.rhythm = { sectionIndex, barIndex };
      }
      if (!first.jianpu && visibleJianpuVoices(bar.riffVoices).length && hasVisiblePrimaryRiff(bar.riff)) {
        first.jianpu = { sectionIndex, barIndex };
      }
    }
    if (first.rhythm && first.jianpu) break;
  }

  return (mode: VoiceMode, sectionIndex: number, barIndex: number) => {
    const bar: Partial<Bar> | undefined = sectionIndex === -1 ? pickup : song.sections[sectionIndex]?.bars[barIndex];
    const name = mode === 'jianpu' ? bar?.riffLabel : bar?.rhythmLabel;
    // An explicit empty string records a cleared name. Older scores omit this field.
    if (typeof name === 'string') return name.trim();
    if (bar?.label?.trim()) return bar.label.trim();
    const start = first[mode];
    return start?.sectionIndex === sectionIndex && start.barIndex === barIndex
      ? (language === 'zh' ? '主聲部' : 'Main') : '';
  };
}
