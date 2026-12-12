import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../integrity/check.ts';
import { elementFaces, facePlace } from '../../surface-pattern/faces.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

function tryRun(f: Fixture, name: string, params: unknown): string | null {
  try {
    f.run(name, params);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

function setup() {
  const f = fixture();
  const wallId = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  const [larch] = f.run('appearance.create', {
    name: 'Modřín',
    color: '#b07a45',
    hatchId: 'hatch.prkna-140',
  });
  return { f, wallId, larch: larch as string };
}

describe('navrh-povrchove-srafy 4.4, 6.2, 6.3 a 8 (P5): příkazy surface.*', () => {
  it('surface.paint: neznámá plocha nebo prvek bez ploch se odmítne a řekne, jaké plochy prvek má', () => {
    const { f, wallId, larch } = setup();
    expect(tryRun(f, 'surface.paint', { elementId: wallId, face: 'top', appearanceId: larch })).toMatch(
      /ref, opp/,
    );
    expect(
      tryRun(f, 'surface.paint', { elementId: wallId, face: 'ref', appearanceId: 'povrch.nic' }),
    ).toMatch(/neexistuje/);
  });

  it('přetření a natočení jsou jeden přepis plochy; paint null zruší jen přetření, reset all vše', () => {
    const { f, wallId, larch } = setup();
    f.run('surface.paint', { elementId: wallId, face: 'ref', appearanceId: larch });
    f.run('surface.setPattern', { elementId: wallId, face: 'ref', angle: 90 });
    expect(f.model.elements[wallId]?.surfaces).toEqual({ ref: { appearanceId: larch, angle: 90 } });
    f.run('surface.paint', { elementId: wallId, face: 'ref', appearanceId: null });
    expect(f.model.elements[wallId]?.surfaces).toEqual({ ref: { angle: 90 } });
    f.run('surface.reset', { elementId: wallId, what: 'all' });
    expect(f.model.elements[wallId]?.surfaces).toBeUndefined();
  });

  it('4.2: přetření povrchem z knihovny ho zkopíruje do projektu (i jeho šrafu); materiál se nemění', () => {
    const { f, wallId } = setup();
    const before = f.model.materials;
    f.run('surface.paint', { elementId: wallId, face: 'opp', appearanceId: 'povrch.cihla-cervena' });
    expect(f.model.display.appearances?.['povrch.cihla-cervena']?.source?.itemId).toBe(
      'povrch.cihla-cervena',
    );
    expect(f.model.display.hatches['hatch.cihelny-obklad']).toBeDefined();
    expect(f.model.materials).toBe(before);
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('Rozhodl Code 19: smazání použitého vlastního povrchu bez náhrady se odmítne; s náhradou se přepíše', () => {
    const { f, wallId, larch } = setup();
    f.run('surface.paint', { elementId: wallId, face: 'opp', appearanceId: larch });
    const mat = Object.values(f.model.materials)[0]!.id;
    f.run('material.update', { materialId: mat, appearanceId: larch });
    expect(tryRun(f, 'appearance.delete', { appearanceId: larch })).toMatch(
      /1 materiálů, 0 typů úprav a 1 ploch/,
    );
    f.run('appearance.delete', { appearanceId: larch, replacementId: 'povrch.omitka-bila' });
    expect(f.model.elements[wallId]?.surfaces).toEqual({ opp: { appearanceId: 'povrch.omitka-bila' } });
    expect(f.model.materials[mat]?.appearanceId).toBe('povrch.omitka-bila');
    expect(f.model.display.appearances?.[larch]).toBeUndefined();
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('Rozhodl Code 19: kopie povrchu z knihovny jde smazat bez náhrady – vrátí se podoba z knihovny', () => {
    const { f, wallId } = setup();
    f.run('appearance.update', { appearanceId: 'povrch.cihla-cervena', color: '#802020' });
    f.run('surface.paint', { elementId: wallId, face: 'opp', appearanceId: 'povrch.cihla-cervena' });
    f.run('appearance.delete', { appearanceId: 'povrch.cihla-cervena' });
    expect(f.model.elements[wallId]?.surfaces?.['opp']?.appearanceId).toBe('povrch.cihla-cervena');
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('6.2 Podle hrany: alignEdge natočí vzor podle hrany obrysu plochy a počátek dá na její začátek', () => {
    const { f, wallId } = setup();
    const face = elementFaces(f.model, f.model.elements[wallId]!)[0]!;
    const ring = face.region[0]!.outer;
    f.run('surface.setPattern', { elementId: wallId, face: face.key, alignEdge: 1 });
    const a = ring[1]!;
    const b = ring[2 % ring.length]!;
    const want = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const s = f.model.elements[wallId]?.surfaces?.[face.key];
    expect(s?.origin).toEqual({ x: a.x, y: a.y });
    expect(s?.angle ?? 0).toBeCloseTo(want);
  });

  it('6.2 Podle hrany s natočeným povrchem: výsledné natočení vzoru = směr hrany (natočení povrchu se odečte)', () => {
    const { f, wallId, larch } = setup();
    f.run('appearance.update', { appearanceId: larch, angle: 90 });
    f.run('surface.paint', { elementId: wallId, face: 'ref', appearanceId: larch });
    const face = elementFaces(f.model, f.model.elements[wallId]!).find((x) => x.key === 'ref')!;
    const ring = face.region[0]!.outer;
    f.run('surface.setPattern', { elementId: wallId, face: 'ref', alignEdge: 0 });
    const a = ring[0]!;
    const b = ring[1]!;
    const edge = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const after = elementFaces(f.model, f.model.elements[wallId]!).find((x) => x.key === 'ref')!;
    expect(facePlace(after, { angle: 90 }).angle).toBeCloseTo(edge);
  });

  it('Rozhodl Code 21 (Shift při přetažení): similar přetře i ostatní plochy prvku se stejným povrchem, jiné ne', () => {
    const { f, wallId, larch } = setup();
    const look = (k: string) => elementFaces(f.model, f.model.elements[wallId]!).find((x) => x.key === k)!;
    f.run('surface.paint', { elementId: wallId, face: 'opp', appearanceId: 'povrch.cihla-cervena' });
    f.run('surface.paint', { elementId: wallId, face: 'ref', appearanceId: larch, similar: true });
    expect(look('ref').appearanceId).toBe(larch);
    expect(look('opp').appearanceId).toBe('povrch.cihla-cervena');
    f.run('surface.paint', { elementId: wallId, face: 'opp', appearanceId: larch });
    f.run('surface.paint', { elementId: wallId, face: 'ref', appearanceId: null, similar: true });
    expect([look('ref').painted, look('opp').painted]).toEqual([false, false]);
  });
});
