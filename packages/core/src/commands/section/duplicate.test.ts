import { describe, expect, it } from 'vitest';
import { testBath } from '../../room-elevation/test-room.ts';
import { fixture } from '../../testing/fixture.ts';

describe('připomínka uživatele 2026-12-13: nový pohled z okna řezu je řez, ne půdorys (Revit Duplicate View)', () => {
  it('section.duplicate: kopie se stejnou čárou a nastavením, „Řez A (2)“, další označení', () => {
    const f = fixture();
    const [id] = f.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 }, scale: 50 });
    const src = f.model.sections[id as string]!;
    const [copyId] = f.run('section.duplicate', { sectionId: src.id });
    const copy = f.model.sections[copyId as string]!;
    expect(copy.kind).toBe('section');
    expect(copy.name).toBe('Řez A (2)');
    expect(copy.mark).toBe('B');
    expect(copy.points).toEqual(src.points);
    expect([copy.scale, copy.styleId, copy.depth]).toEqual([50, src.styleId, src.depth]);
    expect(Object.keys(f.model.views).length).toBe(Object.keys(fixture().model.views).length);
    // Kopie kopie: „Řez A (3)“, ne „Řez A (2) (2)“.
    const [third] = f.run('section.duplicate', { sectionId: copy.id });
    expect(f.model.sections[third as string]!.name).toBe('Řez A (3)');
  });

  it('roomElevation.duplicate: kopie téže místnosti s nastavením, „<název> (2)“', () => {
    const f = fixture();
    const bath = testBath(f);
    const [id] = f.run('roomElevation.create', { roomId: bath.roomId, scale: 20 });
    const src = f.model.roomElevations[id as string]!;
    const [copyId] = f.run('roomElevation.duplicate', { roomElevationId: src.id });
    const copy = f.model.roomElevations[copyId as string]!;
    expect(copy).toEqual({ ...src, id: copyId, name: `${src.name} (2)` });
  });
});
