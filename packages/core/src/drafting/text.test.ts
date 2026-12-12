// Text a popiska 2D kresby v půdorysu i v řezu (STAV-interier 2, 3; základy 22, 28, 29).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { fixture } from '../testing/fixture.ts';
import { draftsAt } from './pick.ts';

function scene() {
  const f = fixture();
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(1500, -1000),
    kind: 'elevation',
  });
  return { f, sid: sid as string };
}

describe('STAV-interier 2 – text', () => {
  it('STAV-interier 2: text v řezu – kreslí se jako text s výškou na papíře, patří řezu a skupině Kresba 2D', () => {
    const { f, sid } = scene();
    const [id] = f.run('draft.create', {
      sectionId: sid,
      shape: { kind: 'text', at: vec(100, 1500), text: 'ZÁDA BÍLÁ', height: 2.5 },
    });
    const t = drawSection(f.model, sid).primitives.find(
      (p) => p.source.elementId === id && p.kind === 'text',
    );
    expect(t?.kind === 'text' && [t.text, t.heightMm]).toEqual(['ZÁDA BÍLÁ', 2.5]);
    expect(f.model.drafts[id as string]!.annotationLayerId).toBeTruthy();
    // V půdorysu podlaží není (patří řezu, základ 28).
    expect(drawView(f.model, f.viewId).primitives.some((p) => p.source.elementId === id)).toBe(false);
  });

  it('STAV-interier 2: text v půdorysu, výběr klikem do textu, přepis textu a posun', () => {
    const f = fixture();
    const [id] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'text', at: vec(0, 0), text: 'Šatna', height: 2.5 },
    });
    const view = f.model.views[f.viewId]!;
    const owner = { kind: 'storey' as const, storeyId: f.storeyId };
    // Uprostřed textu (1:50 → výška 125 mm, šířka ~ 5 × 0,6 × 125).
    expect(draftsAt(f.model, view, owner, vec(150, 0), 10).map((h) => h.id)).toContain(id);
    f.run('draft.update', { draftIds: [id], text: 'Šatna 1.07' });
    const s = f.model.drafts[id as string]!.shape;
    expect(s.kind === 'text' && s.text).toBe('Šatna 1.07');
    expect(() => f.run('draft.update', { draftIds: [id], text: '  ' })).toThrow();
  });
});

describe('STAV-interier 3 – popiska', () => {
  it('STAV-interier 3: popiska = tečka na hrotu, odkazová čára se zalomením, text nad poličkou na straně od hrotu', () => {
    const { f, sid } = scene();
    const [id] = f.run('draft.create', {
      sectionId: sid,
      shape: { kind: 'label', tip: vec(0, 0), elbow: vec(-500, 500), text: 'ŠATNÍ TYČ', height: 2.5 },
    });
    const ps = drawSection(f.model, sid).primitives.filter((p) => p.source.elementId === id);
    expect(ps.some((p) => p.kind === 'fill' && p.source.role === 'tečka popisky')).toBe(true);
    const line = ps.find((p) => p.kind === 'line');
    if (line?.kind !== 'line') throw new Error('chybí čára');
    // Hrot, zalomení, konec poličky vlevo (zalomení je vlevo od hrotu).
    expect(line.points).toHaveLength(3);
    expect(line.points[2]!.x).toBeLessThan(-500);
    expect(line.points[2]!.y).toBeCloseTo(500, 6);
    const t = ps.find((p) => p.kind === 'text');
    expect(t?.kind === 'text' && t.at.y).toBeGreaterThan(500);
  });
  it('STAV-interier 3 (kontrola rozdílu): popiska se neprodlužuje – element.extend ji odmítne (žádný prázdný krok Zpět)', () => {
    const { f, sid } = scene();
    f.run('draft.create', { sectionId: sid, shape: { kind: 'line', a: vec(2000, 0), b: vec(2000, 3000) } });
    const [id] = f.run('draft.create', {
      sectionId: sid,
      shape: { kind: 'label', tip: vec(0, 1000), elbow: vec(500, 1000), text: 'police', height: 2.5 },
    });
    expect(() => f.run('element.extend', { elementId: id, end: 'end' })).toThrow(/Prodloužit jde/);
  });
});
