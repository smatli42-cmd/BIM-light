import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { ELECTRO_STYLE } from '../electro/display.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';
import type { Section } from './types.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
const byMark = (f: Fixture, mark: string) =>
  Object.values(f.model.sections).find((s) => s.kind === 'elevation' && s.mark === mark) as Section;
const patterns = (f: Fixture, s: Section, elementId?: string) =>
  drawSection(f.model, s.id).primitives.filter(
    (p): p is Line =>
      p.kind === 'line' &&
      p.source.role === 'povrchová šrafa' &&
      (elementId === undefined || p.source.elementId === elementId),
  );
const matId = (f: Fixture, name: string) =>
  Object.values(f.model.materials).find((m) => m.name === name)?.id as string;

/** Dvě stěny ze Zdiva keramického s výchozím povrchem se šrafou plechu po 500 mm (svislé čáry). */
function facade(hatch = 'hatch.plech-falc-500') {
  const f = fixture();
  const south = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  const east = f.line({ x: 6000, y: 0 }, { x: 6000, y: 4000 });
  const [look] = f.run('appearance.create', { name: 'Plech', color: '#5a6066', hatchId: hatch });
  f.run('material.update', { materialId: matId(f, 'Zdivo keramické'), appearanceId: look });
  return { f, south, east, look: look as string };
}

describe('navrh-povrchove-srafy 5 (P2): povrchová šrafa v pohledu a řezu', () => {
  it('Jižní pohled: líc stěny 6 m má svislé čáry plechu po 500 mm od levého dolního rohu líce', () => {
    const { f, south } = facade();
    const lines = patterns(f, byMark(f, '1'), south);
    const xs = [...new Set(lines.map((l) => Math.round((l.points[0] as { x: number }).x)))].sort(
      (a, b) => a - b,
    );
    expect(xs.length).toBeGreaterThanOrEqual(11);
    expect(xs.slice(1).every((x, i) => x - (xs[i] as number) === 500)).toBe(true);
    expect(
      lines.every((l) => l.points.every((p) => Math.abs(p.x - (l.points[0] as { x: number }).x) < 1e-6)),
    ).toBe(true);
  });

  it('stěna z boku (kolmá k pohledu) vzor nemá; pero a barva čar jsou z povrchu', () => {
    const { f, east } = facade();
    expect(patterns(f, byMark(f, '1'), east)).toEqual([]);
    const [one] = patterns(f, byMark(f, '1'));
    expect(one?.stroke.pen).toBe(1);
    expect(one?.stroke.color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('natočení povrchu 90° otočí čáry: plech po 500 mm vodorovně', () => {
    const { f, south, look } = facade();
    f.run('appearance.update', { appearanceId: look, angle: 90 });
    const lines = patterns(f, byMark(f, '1'), south);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => Math.abs((l.points[0]?.y ?? 0) - (l.points[1]?.y ?? 1)) < 1e-6)).toBe(true);
  });

  it('Rozhodl Code 12: v měřítku 1 : 500 je cihelný obklad (81 mm) hustší než 0,5 mm a nekreslí se', () => {
    const { f } = facade('hatch.cihelny-obklad');
    const s = byMark(f, '1');
    expect(patterns(f, s).length).toBeGreaterThan(0);
    f.run('section.update', { sectionId: s.id, scale: 500 });
    expect(patterns(f, byMark(f, '1'))).toEqual([]);
  });

  it('materiál bez povrchu nekreslí nic; Elektro má položku vypnutou (Rozhodl Code 10)', () => {
    const { f } = facade();
    f.run('material.update', { materialId: matId(f, 'Zdivo keramické'), appearanceId: null });
    expect(patterns(f, byMark(f, '1'))).toEqual([]);
    expect(ELECTRO_STYLE.items?.['wall.surfacePattern']?.visible).toBe(false);
  });
});
