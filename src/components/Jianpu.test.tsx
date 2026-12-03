import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Jianpu from './Jianpu';

describe('Jianpu', () => {
  it.each([
    ['3_ | 4_', '2/8', '4/4', 1],
    ["3'_ |  | 4'_", '3/8', '4/4', 2],
    ['3_ | 0_', '2/8', '4/4', 2],
    ['1_ | 2_ | 3_', '3/8', '6/8', 1],
    ['1_ | 2_ | 3_', '3/8', undefined, 3]
  ] as const)('respects the parent beat, gaps and rests when grouping %s in a %s measure', (notation, timeSignature, pickupParentTimeSignature, count) => {
    const { container } = render(<Jianpu notation={notation} timeSignature={timeSignature} pickupParentTimeSignature={pickupParentTimeSignature} literalDurations />);
    expect(container.querySelectorAll('[data-jianpu-underline="1"]')).toHaveLength(count);
  });

  it('anchors a compound-beat insertion cursor to the printed sustain', () => {
    const { container, rerender } = render(<Jianpu notation="1_ -_ 2_ | 3" timeSignature="6/8"
      compact literalDurations activeInsertPosition={{ tokenIndex: 0, slotIndex: 2, slotCount: 6 }} />);
    const lane = container.querySelector('[data-jianpu-notation]')!;
    const hold = lane.querySelector<HTMLElement>('span.rounded-full[data-jianpu-onset]')!;
    expect(Number(hold.dataset.jianpuOnset)).toBeCloseTo(1 / 3);
    expect(lane.querySelector('[data-preview-notation-cursor-caret]')).toBeInTheDocument();
    expect(lane.querySelector<HTMLElement>('[data-preview-notation-cursor-beat]')?.style.width).toBe('50%');

    rerender(<Jianpu notation="1_ -_ 2_ | 3" timeSignature="6/8"
      compact literalDurations activeNote={{ tokenIndex: 0, noteIndex: 1 }} />);
    expect(lane.querySelector('[data-jianpu-selected-note-pointer]')).toBeInTheDocument();
    expect(lane.querySelectorAll('.notation-note-pointer')).toHaveLength(1);
  });

  it('shows the insertion position on the requested beat of an empty voice', () => {
    const { container, rerender } = render(<Jianpu notation="" compact timeSignature="4/4"
      activeInsertPosition={{ tokenIndex: 2, slotIndex: 0, slotCount: 4 }} />);
    const lane = container.querySelector('[data-jianpu-notation]')!;
    expect(lane.querySelector('[data-jianpu-insert-onset="2"]')).toBeInTheDocument();
    expect(lane.querySelector<HTMLElement>('[data-preview-notation-cursor-beat]')?.style.left).toBe('50%');
    expect(lane.querySelectorAll('.notation-note-pointer')).toHaveLength(1);
    rerender(<Jianpu notation="" compact timeSignature="4/4" />);
    expect(container.querySelector('.notation-note-pointer')).toBeNull();
  });

  it('reserves space below the selected low octave dots', () => {
    const { container } = render(<Jianpu notation="1,,,= | | |" compact activeNote={{ tokenIndex: 0, noteIndex: 0 }} />);
    const lane = container.querySelector<HTMLElement>('[data-jianpu-notation]')!;
    const dots = [...lane.querySelectorAll<HTMLElement>('span.rounded-full.bg-slate-700:not([data-jianpu-underline])')];
    expect(dots).toHaveLength(3);
    const lastDotBottom = Math.max(...dots.map(dot => parseFloat(dot.style.top) + parseFloat(dot.style.height)));
    expect(parseFloat(lane.style.height)).toBeGreaterThanOrEqual(lastDotBottom);
  });

  it('dispatches a click to the current bar callback even when its note display was reused', () => {
    const first = vi.fn(), next = vi.fn();
    const { container, rerender } = render(<Jianpu notation="1" onNoteClick={first} />);
    const note = container.querySelector<HTMLButtonElement>('button[aria-label^="Select jianpu note"]')!;
    rerender(<Jianpu notation="1" onNoteClick={next} />);
    fireEvent.click(note);
    expect(first).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(0, 0, expect.anything());
    rerender(<Jianpu notation="1" />);
    expect(container.querySelector('button[aria-label^="Select jianpu note"]')).toBeNull();
  });
  it('keeps each dense sixteenth note independently clickable without overlapping its neighbor', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(160);
    try {
      const { container } = render(<Jianpu notation="1=2=3=4= | | |" compact onNoteClick={vi.fn()}
        activeNote={{ tokenIndex: 0, noteIndex: 1 }} />);
      const targets = [...container.querySelectorAll<HTMLElement>('button[aria-label^="Select jianpu note"]')];
      expect(targets).toHaveLength(4);
      for (const [index, target] of targets.entries()) {
        const center = parseFloat(target.style.left);
        const halfWidth = parseFloat(target.style.width) / 2;
        if (index) {
          const previous = targets[index - 1];
          expect(center - halfWidth).toBeGreaterThanOrEqual(parseFloat(previous.style.left) + parseFloat(previous.style.width) / 2 - 0.01);
        }
      }
      expect(targets[1]).toHaveAttribute('aria-pressed', 'true');
      expect(parseFloat(container.querySelector<HTMLElement>('[data-jianpu-selected-note-highlight]')!.style.width))
        .toBeLessThanOrEqual(parseFloat(targets[1].style.width));
    } finally { width.mockRestore(); }
  });

  it('keeps ordinary compact jianpu at the normal height', () => {
    const { container } = render(
      <Jianpu notation="1 2 3 4" compact />
    );

    const root = container.firstElementChild as HTMLElement;
    const firstDigit = Array.from(container.querySelectorAll<HTMLElement>('span'))
      .find((node) => node.textContent === '1');

    expect(root.style.height).toBe('20px');
    expect(firstDigit?.style.top).toBe('9.25px');
  });

  it('keeps compact triplet marks above the jianpu underline', () => {
    const { container } = render(
      <Jianpu notation="1_t2_t3_t" compact />
    );

    const root = container.firstElementChild as HTMLElement;
    const tripletMark = container.querySelector<HTMLElement>('[data-jianpu-triplet-mark]');
    const tripletLines = tripletMark?.querySelectorAll<HTMLElement>('[data-jianpu-triplet-line-segment]');
    const tripletNumber = tripletMark?.querySelector<HTMLElement>('.font-semibold');

    expect(root.style.height).toBe('24px');
    expect(tripletMark).not.toBeNull();
    expect(tripletNumber?.style.top).toBe('1.8px');
    expect(tripletNumber).not.toHaveClass('bg-white');
    expect(container.querySelector<HTMLElement>('span[style*="12.25px"]')).not.toBeNull();
    expect(tripletLines).toHaveLength(2);
    expect(tripletLines?.[0].style.top).toBe('5px');
    expect(tripletLines?.[1].style.top).toBe('5px');
  });

  it.each(['preview', 'editor'] as const)('groups quarter triplets across beat tokens in %s', (renderMode) => {
    const widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    try {
      const { container } = render(<Jianpu notation="1t 7,t | 5,t | 3, | 5," renderMode={renderMode} />);
      const marks = container.querySelectorAll<HTMLElement>('[data-jianpu-triplet-mark]');
      expect(marks).toHaveLength(1);
      expect(parseFloat(marks[0].style.width)).toBeGreaterThan(renderMode === 'editor' ? 100 : 25);
      // Quarter notes have no eighth-note underline.
      expect(container.querySelectorAll('[data-jianpu-underline]')).toHaveLength(0);
    } finally {
      widthSpy.mockRestore();
    }
  });

  it('keeps consecutive triplets in groups of three and breaks at a real gap', () => {
    const consecutive = render(<Jianpu notation="1t 2t | 3t | 4t 5t | 6t" />);
    expect(consecutive.container.querySelectorAll('[data-jianpu-triplet-mark]')).toHaveLength(2);
    const gap = render(<Jianpu notation="1_t 2_t | 3_t | 4" />);
    expect(gap.container.querySelectorAll('[data-jianpu-triplet-mark]')).toHaveLength(2);
  });

  it('anchors a cross-bar slur on the sounded note before sustain dashes', () => {
    const widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    try {
      const { container } = render(
        <Jianpu
          notation="5 | - | - | (-"
          nextNotationForCrossBar="5_)1'_ | 7_(5_ | 5_)3_ | 4_(5_"
          compact
        />
      );

      const outgoingSlur = container.querySelector<SVGPathElement>('[data-jianpu-slur="outgoing"]');

      expect(outgoingSlur).not.toBeNull();
      expect(outgoingSlur?.getAttribute('d')).toMatch(/^M 50 /);
    } finally {
      widthSpy.mockRestore();
    }
  });

  it('does not draw a self slur when one note ends a cross-bar slur and starts the next', () => {
    const { container } = render(
      <Jianpu
        notation="(4') | - | 4'_) 6_ | 7_ 1'_"
        previousNotationForCrossBar="1' | - | 1'_ 2'_ | 3'_ (4'_"
        compact
      />
    );

    expect(container.querySelector('[data-jianpu-slur="self"]')).toBeNull();
    expect(container.querySelectorAll('[data-jianpu-slur="pair"]')).toHaveLength(1);
  });

  it.each(['0', ''])('keeps a marked hold on its own beat after a rest or gap (%s)', gap => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    try {
      const { container } = render(<Jianpu notation={`5 | ${gap} | (- | 5)`} compact />);
      const path = container.querySelector('[data-jianpu-slur="pair"]');
      expect(path?.getAttribute('d')).toMatch(/^M 250 /);
    } finally {
      width.mockRestore();
    }
  });

  it('still draws an explicitly self-contained slur without an incoming cross-bar slur', () => {
    const { container } = render(<Jianpu notation="(1)" compact />);

    expect(container.querySelectorAll('[data-jianpu-slur="self"]')).toHaveLength(1);
    expect(container.querySelector('[data-jianpu-slur="outgoing"]')).toBeNull();
  });

  it('draws both halves of a tie chain at a new line without inventing a self tie', () => {
    const { container } = render(<Jianpu notation="(1) | 1)" incomingTie compact />);
    expect(container.querySelector('[data-jianpu-slur="incoming"]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-slur="pair"]')).toBeInTheDocument();
    expect(container.querySelector('[data-jianpu-slur="self"]')).toBeNull();
    expect(container.querySelector('[data-jianpu-slur="outgoing"]')).toBeNull();
  });

  it('projects a crossing arc onto the next note using the destination beat unit', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(240);
    try {
      const nextNotation = '4_) 1_ 2_ | 3_ 4_ 5_';
      const destination = render(<Jianpu notation={nextNotation} timeSignature="6/8" compact />);
      const destinationHead = destination.container.querySelector<HTMLElement>('[data-jianpu-onset="0"]')!;
      const { container } = render(<Jianpu notation="1 | 2 | 3 | (4" timeSignature="4/4" compact
        nextNotationForCrossBar={nextNotation} nextTimeSignatureForCrossBar="6/8" />);
      const path = container.querySelector('[data-jianpu-slur="outgoing"]')!;
      const coordinates = path.getAttribute('d')!.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
      // Match the projected endpoint to the actual note in the following measure.
      expect(coordinates[6]).toBeCloseTo(240 + 18 + parseFloat(destinationHead.style.left));
    } finally { width.mockRestore(); }
  });

  it('lands a slur in the narrower destination voice on a scaled chart', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return Number(this.closest<HTMLElement>('[data-lane-width]')?.dataset.laneWidth ?? 0);
    });
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const lane = this.closest<HTMLElement>('[data-lane-width]');
      return DOMRect.fromRect({ x: Number(lane?.dataset.laneLeft ?? 0), width: Number(lane?.dataset.laneWidth ?? 0) / 2 });
    });
    try {
      const nextNotation = '4_) 1_ 2_ | 3_ 4_ 5_';
      const { container } = render(<>
        <div className="sheet-bar">
          <div data-jianpu-voice="harmony-from" data-lane-width="240" data-lane-left="100">
            <Jianpu notation="1 | 2 | 3 | (4" timeSignature="4/4" compact
              nextNotationForCrossBar={nextNotation} nextTimeSignatureForCrossBar="6/8" crossBarDestinationVoice="harmony-to" />
          </div>
        </div>
        <div className="sheet-bar">
          <div data-lane-width="146" data-lane-left="224"><Jianpu notation="1 2" compact /></div>
          <div data-jianpu-voice="harmony-to" data-lane-width="112" data-lane-left="241">
            <Jianpu notation={nextNotation} timeSignature="6/8" compact />
          </div>
        </div>
      </>);
      const destination = container.querySelector<HTMLElement>('[data-jianpu-voice="harmony-to"] [data-jianpu-onset="0"]')!;
      const path = container.querySelector('[data-jianpu-slur="outgoing"]')!;
      const coordinates = path.getAttribute('d')!.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
      expect(coordinates[6]).toBeCloseTo((241 - 100) * 2 + parseFloat(destination.style.left));
    } finally {
      bounds.mockRestore();
      width.mockRestore();
    }
  });
});
