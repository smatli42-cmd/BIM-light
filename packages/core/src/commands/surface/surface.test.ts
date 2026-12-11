import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../integrity/check.ts';
import { elementFaces, facePlace } from '../../surface-pattern/faces.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const matId = (f: Fixture, name: string) =>
  Object.values(f.model.materials).find((m) => m.name === name)?.id as string;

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
  const [larch] = f.run('material.create', {
    name: 'Modřín',
    category: 'Dřevo',
    color: '#b07a45',
    hatchId: 'hatch.drevo',
    surfaceHatchId: 'hatch.prkna-140',
  });
  return { f, wallId, larch: larch as string };
}

describe('navrh-povrchove-srafy 4.4, 6.2, 6.3 a 8 (P5): příkazy surface.*', () => {
  it('surface.paint: neznámá plocha nebo prvek bez ploch se odmítne a řekne, jaké plochy prvek má', () => {
    const { f, wallId, larch } = setup();
    expect(tryRun(f, 'surface.paint', { elementId: wallId, face: 'top', materialId: larch })).toMatch(
      /ref, opp/,
    );
    expect(tryRun(f, 'surface.paint', { elementId: wallId, face: 'ref', materialId: 'nic' })).toMatch(
      /neexistuje/,
    );
  });

  it('přetření a natočení jsou jeden přepis plochy; paint null zruší jen přetření, reset all vše', () => {
    const { f, wallId, larch } = setup();
    f.run('surface.paint', { elementId: wallId, face: 'ref', materialId: larch });
    f.run('surface.setPattern', { elementId: wallId, face: 'ref', angle: 90 });
    expect(f.model.elements[wallId]?.surfaces).toEqual({ ref: { materialId: larch, angle: 90 } });
    f.run('surface.paint', { elementId: wallId, face: 'ref', materialId: null });
    expect(f.model.elements[wallId]?.surfaces).toEqual({ ref: { angle: 90 } });
    f.run('surface.reset', { elementId: wallId, what: 'all' });
    expect(f.model.elements[wallId]?.surfaces).toBeUndefined();
  });

  it('6.3: smazání přetřeného materiálu bez náhrady vrátí plochu na materiál vrstvy, celistvost bez chyb', () => {
    const { f, wallId, larch } = setup();
    f.run('surface.paint', { elementId: wallId, face: 'opp', materialId: larch });
    f.run('material.delete', { materialId: larch });
    expect(f.model.elements[wallId]?.surfaces).toBeUndefined();
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('6.3: s náhradou dostane přetřená plocha náhradní materiál', () => {
    const { f, wallId, larch } = setup();
    f.run('surface.paint', { elementId: wallId, face: 'opp', materialId: larch });
    const to = matId(f, 'Zdivo keramické');
    f.run('material.delete', { materialId: larch, replacementId: to });
    expect(f.model.elements[wallId]?.surfaces).toEqual({ opp: { materialId: to } });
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

  it('6.2 Podle hrany s natočeným materiálem: výsledné natočení vzoru = směr hrany (natočení materiálu se odečte)', () => {
    const { f, wallId, larch } = setup();
    f.run('material.update', { materialId: larch, surfaceHatchAngle: 90 });
    f.run('surface.paint', { elementId: wallId, face: 'ref', materialId: larch });
    const face = elementFaces(f.model, f.model.elements[wallId]!).find((x) => x.key === 'ref')!;
    const ring = face.region[0]!.outer;
    f.run('surface.setPattern', { elementId: wallId, face: 'ref', alignEdge: 0 });
    const a = ring[0]!;
    const b = ring[1]!;
    const edge = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const after = elementFaces(f.model, f.model.elements[wallId]!).find((x) => x.key === 'ref')!;
    expect(facePlace(after, { angle: 90 }).angle).toBeCloseTo(edge);
  });
});
