import { describe, expect, it } from 'vitest';
import {
  BACH_QUARTER_OUTLINE_METRICS,
  BACH_QUARTER_STEM_RIGHT_INSET_EM,
  getBachGlyphAnchor,
  getBachHeadCenterOffsetEm,
  getBachNoteContoursFromBaseline,
  getBachCrossHeadProfile
} from './bachRhythmMetrics';

describe('Bach rhythm glyph metrics', () => {
  it.each([
    ['w', 409, 61, 384],
    ['h', 294, 8, 252],
    ['q', 294, 8, 252],
    ['e', 294, 8, 252],
    ['s', 294, 8, 252]
  ] as const)('finds the %s head center even when a flag extends past it', (base, advance, left, right) => {
    expect(getBachHeadCenterOffsetEm(base, false)).toBeCloseTo((left + right - advance) / 2000);
  });
  it.each([
    ['w', 494, 2, 607],
    ['h', 494, 10, 601],
    ['q', 345, 23, 319],
    ['e', 227, 21, 269],
    ['s', 208, 10, 294]
  ] as const)('uses the full %s rest outline to locate its center', (base, advance, left, right) => {
    expect(getBachHeadCenterOffsetEm(base, true)).toBeCloseTo((left + right - advance) / 2000, 5);
  });
  it('distinguishes a stand-alone flagged eighth from the quarter glyph used under a beam', () => {
    const standalone = getBachGlyphAnchor('e', false).xEm + getBachHeadCenterOffsetEm('e', false);
    const beamed = getBachGlyphAnchor('q', false).xEm + getBachHeadCenterOffsetEm('q', false);
    expect(standalone * 17).toBeCloseTo(-1.479, 3);
    expect(beamed * 17).toBeCloseTo(0.051, 3);
  });
  it.each([17, 22.78, 30.6])('fits the crosshead to Bach notehead and stem edges at %ipx', font => {
    const profile = getBachCrossHeadProfile(50, 20, font);
    const unit = font / 1000;
    const origin = 50 + .02 * font - 147 * unit;
    expect(profile.left).toBeCloseTo(origin + 8 * unit);
    expect(profile.right).toBeCloseTo(origin + 252 * unit);
    expect(profile.bottom - profile.top).toBeCloseTo(.197 * font);
    expect(profile.stemBottom).toBeGreaterThan(profile.top);
    expect(profile.stemBottom).toBeLessThan(20);
  });
  it.each(['w', 'h', 'q', 'e', 's'] as const)('locates %s noteheads from their baseline without including the font line box', base => {
    const contours = getBachNoteContoursFromBaseline(20, 24, base);
    expect(contours.noteheadTop).toBeCloseTo(20 - (base === 'w' ? .237 : .197) * 24);
    expect(contours.noteheadBottom).toBeCloseTo(20 - (base === 'w' ? .017 : 0) * 24);
    expect(contours.top).toBeLessThanOrEqual(contours.noteheadTop);
  });
  it('anchors beams to the center of the crotchet stem outline', () => {
    const stemCenter = (
      BACH_QUARTER_OUTLINE_METRICS.stemLeft + BACH_QUARTER_OUTLINE_METRICS.stemRight
    ) / 2;
    const anchoredX = BACH_QUARTER_OUTLINE_METRICS.advanceWidth
      - (BACH_QUARTER_STEM_RIGHT_INSET_EM * BACH_QUARTER_OUTLINE_METRICS.unitsPerEm);

    expect(anchoredX).toBe(stemCenter);
    expect(BACH_QUARTER_STEM_RIGHT_INSET_EM).toBe(0.0485);
  });
});
