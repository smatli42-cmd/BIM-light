import { describe, expect, it } from 'vitest';
import { shapeSegments } from '../drafting/path.ts';
import type { DraftShape } from '../drafting/types.ts';
import { draftCandidates, type SnapDraft } from './draft-snap.ts';

const circle: DraftShape = { kind: 'circle', center: { x: 0, y: 0 }, radius: 300 };
const snapCircle: SnapDraft = {
  ownerId: 'k',
  segments: shapeSegments(circle),
  points: [],
  centers: [{ x: 0, y: 0 }],
};
const kinds = (raw: { x: number; y: number }, from: { x: number; y: number } | null = null) =>
  draftCandidates([snapCircle], [], [], raw, 10, from).map((c) => c.kind);

describe('navrh-editor-2d-2 / ED3 úchopy: střed, kvadrant, tečna, kolmice u kružnice', () => {
  it('střed kružnice se nabídne i ze třetiny poloměru, dál už ne', () => {
    expect(kinds({ x: 80, y: 40 })).toContain('center');
    expect(kinds({ x: 150, y: 0 })).not.toContain('center');
  });

  it('kvadrant na obvodu, tečna a kolmice z předchozího bodu', () => {
    expect(kinds({ x: 300, y: 3 })).toContain('quadrant');
    // Z bodu (600, 0) je tečna v (150, ±259,8), kolmice v (300, 0).
    expect(kinds({ x: 150, y: 259 }, { x: 600, y: 0 })).toContain('tangent');
    expect(kinds({ x: 299, y: 2 }, { x: 600, y: 0 })).toContain('perpendicular');
  });
});
