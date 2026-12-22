import type { Bar, Song } from '../types';
import { normalizeTempoBpm } from '../utils/tempoUtils';
import { barsForVisit } from './auditionSongMap';
import { buildChordAudition } from './chordAudition';
import type { PracticeMarker } from './referencePractice';
import { normalizeSongMap, songMapLabel } from './songMap';

/** One pass through a section, in the order the chart is performed. */
export interface SectionVisit { label: string; start: number }
export interface SectionRoute {
  visits: SectionVisit[];
  /** Chart seconds to recording seconds; null when neither tempo is known. */
  scale: number | null;
}

// Only meter, tempo and navigation decide length. Leave out harmony and notes, whose gaps would stop the walk.
const timingOnly = (bar: Bar): Bar => ({
  id: bar.id, chords: [], closed: bar.closed, tempo: bar.tempo, resetTempo: bar.resetTempo,
  timeSignature: bar.timeSignature, partialMeasure: bar.partialMeasure,
  unmeteredChordLines: bar.unmeteredChordLines, repeatStart: bar.repeatStart, repeatEnd: bar.repeatEnd,
  ending: bar.ending, leftMarker: bar.leftMarker, rightMarker: bar.rightMarker
});

/**
 * Follow the song map when there is one, otherwise the written repeats and D.S./D.C. signs.
 * A free-time bar has no known length, so the route ends there.
 */
export function buildSectionRoute(song: Song, referenceBpm: number | undefined): SectionRoute | null {
  const chartBpm = normalizeTempoBpm(song.tempo);
  const sections = song.sections.map(section => ({ ...section, bars: section.bars.map(timingOnly) }));
  const base: Song = { ...song, sections, tempo: chartBpm ?? referenceBpm };
  const hasMap = Boolean(normalizeSongMap(song.setlistSongMap) ?? normalizeSongMap(song.songMap));
  const target = { sectionId: '', barId: '', slotIndex: 0 };
  let plan = buildChordAudition(base, target, 'practice', false);
  if (!hasMap || !plan.bars.length) {
    // No usable map: play the score as written, taking repeats inside each section.
    plan = buildChordAudition({ ...base, songMap: undefined, setlistSongMap: undefined,
      sections: sections.map(section => ({ ...section, bars: barsForVisit(section.bars, 1, 1) })) }, target, 'practice', false);
  }
  const visits: SectionVisit[] = [];
  let last: number | undefined;
  for (const bar of plan.bars) {
    if (bar.mapVisit === last) continue;
    last = bar.mapVisit;
    const title = bar.sourceTitle?.trim();
    const mapped = bar.mapLabel?.trim() || String(visits.length + 1);
    visits.push({ start: bar.start, label: title && songMapLabel(title).name === songMapLabel(mapped).name ? title : mapped });
  }
  if (visits.length < 2) return null;
  const scale = chartBpm ? (referenceBpm ? chartBpm / referenceBpm : 1) : referenceBpm ? 1 : null;
  return { visits, scale };
}

const sameSection = (a: string, b: string) => songMapLabel(a).name.toLowerCase() === songMapLabel(b).name.toLowerCase();

/** A saved position is only trusted while the chart still has that section there. */
export const markerVisit = (route: SectionRoute, marker: PracticeMarker) =>
  marker.visit !== undefined && route.visits[marker.visit] && sameSection(route.visits[marker.visit].label, marker.label)
    ? marker.visit : undefined;

export const estimatedId = (visit: number) => `estimate-${visit}`;

/**
 * Place every other section from the ones marked by ear. Between two marks the chart is stretched
 * to fit; outside them it runs at the reference tempo, so one correction moves everything after it.
 */
export function estimateMarkers(route: SectionRoute, markers: PracticeMarker[], skipped: number[], duration: number): PracticeMarker[] {
  const marked = markers.flatMap(marker => {
    const visit = markerVisit(route, marker);
    return visit === undefined ? [] : [{ visit, time: marker.time, chart: route.visits[visit].start }];
  }).sort((a, b) => a.visit - b.visit);
  const anchors: typeof marked = [];
  for (const mark of marked) if (!anchors.length || mark.time > anchors.at(-1)!.time) anchors.push(mark);
  if (!anchors.length || duration <= 0) return [];
  const first = anchors[0], end = anchors.at(-1)!;
  const scale = route.scale ?? (end !== first ? (end.time - first.time) / (end.chart - first.chart) : null);
  const taken = new Set([...marked.map(mark => mark.visit), ...skipped]);

  return route.visits.flatMap((visit, index) => {
    if (taken.has(index)) return [];
    const after = anchors.findIndex(anchor => anchor.visit > index);
    let time: number;
    if (after > 0) {
      const from = anchors[after - 1], to = anchors[after];
      time = from.time + (visit.start - from.chart) / (to.chart - from.chart) * (to.time - from.time);
    } else {
      if (scale === null) return [];
      const anchor = after === 0 ? first : end;
      time = anchor.time + (visit.start - anchor.chart) * scale;
    }
    // Rounding may land a hair before zero; anything earlier is not on this recording.
    if (time < -0.05 || time > duration - 1) return [];
    return [{ id: estimatedId(index), label: visit.label, time: Math.max(0, Math.round(time * 10) / 10), visit: index, estimated: true }];
  });
}
