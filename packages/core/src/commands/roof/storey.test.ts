import { describe, expect, it } from 'vitest';
import type { Beam } from '../../beam/types.ts';
import { roofGeometry } from '../../roof/planes.ts';
import type { Roof } from '../../roof/types.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

// Připomínka uživatele 2026-11-29: u střechy změnit, ke kterému podlaží patří (Revit Base Level,
// Archicad Home Story). Výchozí (připomínka 2026-11-29, druhá): odsazení zůstane a střecha se přesune
// s podlažím; keepElevation = zůstane ve stejné absolutní výšce a přepočte se odsazení.

function setup() {
  const f = fixture();
  const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const typeId = Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')!.id;
  const w = f.line({ x: 0, y: 0 }, { x: 8000, y: 0 });
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: { x: 0, y: -300 }, b: { x: 8000, y: 6000 } },
    shape: 'gable',
    slope: 40,
    refOffset: 5800,
  });
  return { f, s2: s2 as string, roofId: roofId as string, w };
}

const roof = (f: Fixture, id: string) => f.model.elements[id] as Roof;
const refZ = (f: Fixture, id: string) => roofGeometry(f.model, roof(f, id)).refZ;
const absBeams = (f: Fixture) =>
  Object.values(f.model.elements)
    .filter((e): e is Beam => e.category === 'beam')
    .map((b) => {
      const e = f.model.storeys[b.storeyId]?.elevation ?? 0;
      return { storeyId: b.storeyId, z: Math.round(b.start.z + e), x: Math.round(b.start.x) };
    })
    .sort((a, b) => a.x - b.x || a.z - b.z);
const wallTop = (f: Fixture, w: string) => {
  const r = f.editor.query('wall.roofTop', { wallIds: [w] });
  return r.ok ? (r.data as { maxTop: number }[])[0]?.maxTop : undefined;
};

describe('připomínka uživatele 2026-11-29 / domovské podlaží střechy: roof.setStorey', () => {
  it('připomínka 2026-11-29 (2): výchozí = odsazení zůstane, střecha se přesune s podlažím; Undo vrátí', () => {
    const { f, s2, roofId } = setup();
    const before = refZ(f, roofId);
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2 });
    expect(roof(f, roofId).storeyId).toBe(s2);
    expect(roof(f, roofId).refOffset).toBe(5800);
    expect(refZ(f, roofId)).toBe(before + 3000);
    f.editor.undo();
    expect(roof(f, roofId).storeyId).toBe(f.storeyId);
    expect(refZ(f, roofId)).toBe(before);
  });

  it('výchozí posun: připojená stěna i krov jdou se střechou (o výšku podlaží výš)', () => {
    const { f, s2, roofId, w } = setup();
    f.run('wall.attachRoof', { wallIds: [w], roofId });
    f.run('roofFrame.create', { roofId, collars: true });
    const top = wallTop(f, w) as number;
    const beams = absBeams(f).map(({ z, x }) => ({ z: z + 3000, x }));
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2 });
    expect(wallTop(f, w)).toBeCloseTo(top + 3000, 0);
    expect(absBeams(f).map(({ z, x }) => ({ z, x }))).toEqual(beams);
  });

  it('keepElevation true (volba „zachovat výšku“): střecha zůstane, přepočte se odsazení', () => {
    const { f, s2, roofId } = setup();
    const before = refZ(f, roofId);
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    expect(roof(f, roofId).refOffset).toBe(2800);
    expect(refZ(f, roofId)).toBe(before);
  });

  it('vazby: stěna připojená ke střeše a vygenerovaný krov zůstanou na místě, trámy patří novému podlaží', () => {
    const { f, s2, roofId, w } = setup();
    f.run('wall.attachRoof', { wallIds: [w], roofId });
    f.run('roofFrame.create', { roofId, collars: true });
    const top = wallTop(f, w);
    const beams = absBeams(f).map(({ z, x }) => ({ z, x }));
    expect(beams.length).toBeGreaterThan(3);
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    expect(wallTop(f, w)).toBe(top);
    expect(f.wall(w).roofAttach?.roofId).toBe(roofId);
    expect(absBeams(f).map(({ z, x }) => ({ z, x }))).toEqual(beams);
    expect(new Set(absBeams(f).map((b) => b.storeyId))).toEqual(new Set([s2]));
  });

  it('vazby (revize RS-9): plné vazby krovu zůstanou pod střechou i s keepElevation', () => {
    const { f, s2, roofId } = setup();
    f.run('roofFrame.create', { roofId, preset: 'standing2' });
    const levels = () =>
      Object.values(f.model.elements)
        .flatMap((e) => (e.category === 'beam' && ['purlin', 'collar'].includes(e.role) ? [e] : []))
        .map(
          (b) =>
            `${b.generator?.key} ${Math.round((f.model.storeys[b.storeyId]?.elevation ?? 0) + b.start.z)}`,
        )
        .sort();
    const before = levels();
    expect(before.length).toBeGreaterThan(4);
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    expect(levels()).toEqual(before);
  });

  it('vazby: pozednice končí o vnitřní líc štítů i po přesunu střechy na podlaží bez zdí (podkroví)', () => {
    const { f, s2, roofId, w } = setup();
    const n = f.line({ x: 8000, y: 0 }, { x: 8000, y: 6000 });
    const e = f.line({ x: 8000, y: 6000 }, { x: 0, y: 6000 });
    const s = f.line({ x: 0, y: 6000 }, { x: 0, y: 0 });
    f.run('wall.attachRoof', { wallIds: [w, n, e, s], roofId });
    f.run('roofFrame.create', { roofId, collars: false });
    const beams = absBeams(f).map(({ z, x }) => ({ z, x }));
    f.run('roof.setStorey', { roofIds: [roofId], storeyId: s2, keepElevation: true });
    expect(absBeams(f).map(({ z, x }) => ({ z, x }))).toEqual(beams);
  });

  it('střechu ve skupině nejde přesunout samotnou, neexistující podlaží = chyba', () => {
    const { f, s2, roofId } = setup();
    expect(f.editor.execute('roof.setStorey', { roofIds: [roofId], storeyId: 'nic' }).ok).toBe(false);
    f.run('group.create', { memberIds: [roofId], name: 'Střecha' });
    const r = f.editor.execute('roof.setStorey', { roofIds: [roofId], storeyId: s2 });
    expect(!r.ok && r.error.message).toMatch(/skupin/);
  });
});
