// Konstrukce schodiště (připomínka uživatele 2026-12-02: „při přepínání typů se nic neděje“; čtyři typy –
// monolitické, schodnicové, konzolové, s bočními schodnicemi; Revit Monolithic / Assembled stair, Stringer /
// Carriage).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { stairSolids } from './solids.ts';
import { structureLines } from './plan-structure.ts';
import { projectV72toV73 } from './project.ts';

const K = 'katalog-schodiste 17';

function stair(): Fixture & { id: string } {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
  });
  return Object.assign(f, { id });
}

const solids = (f: Fixture) => {
  const s = allStairs(f.model)[0]!;
  const g = stairGeometry(f.model, s);
  if (typeof g === 'string') throw new Error(g);
  return stairSolids(g, s.width);
};

describe(`${K}: přepnutí typu schodiště změní konstrukci (hlášení uživatele 2026-12-02)`, () => {
  it(`${K}: typ s bočními schodnicemi místo monolitu – 3D má schodnice a samostatné nášlapy, ne desku`, () => {
    const f = stair();
    const before = solids(f).map((x) => x.key);
    const [typeId = ''] = f.run('stairType.create', { structure: 'stringers' });
    f.run('stair.update', { stairId: f.id, typeId });
    const after = solids(f).map((x) => x.key);
    expect(after).not.toEqual(before);
    expect(after.some((k) => k.includes('stringer'))).toBe(true);
  });
});

const withType = (f: Fixture & { id: string }, from: string) => {
  const [typeId = ''] = f.run('stairType.create', { from });
  f.run('stair.update', { stairId: f.id, typeId });
  return typeId;
};

describe(`${K}: čtyři konstrukce schodiště`, () => {
  it(`${K}: knihovna – s prvním schodištěm jsou v projektu čtyři typy, výchozí monolitické`, () => {
    const f = stair();
    const types = Object.values(f.model.stairTypes);
    expect(types.map((t) => t.structure).sort()).toEqual(['cantilever', 'carriage', 'slab', 'stringers']);
    expect(f.model.stairTypes[allStairs(f.model)[0]!.typeId]?.name).toBe('Monolitické 170/290');
  });

  it(`${K}: trámové (schodnicové) – středová zubová schodnice pod nášlapy, nášlapy z dřeva přes celou šířku`, () => {
    const f = stair();
    withType(f, 'schodnicove');
    const all = solids(f);
    const tread = all.find((x) => x.key === 'run:1:tread:2')!;
    const str = all.filter((x) => x.key.startsWith('run:1:stringer:1:'));
    expect(str).toHaveLength(17);
    const ys = (x: typeof tread) => x.faces.flat().map((p) => p.y);
    expect(Math.max(...ys(tread)) - Math.min(...ys(tread))).toBeCloseTo(1000, 3);
    // Schodnice ve středu (šířka 15) a celá pod nášlapem.
    expect(Math.max(...ys(str[1]!)) - Math.min(...ys(str[1]!))).toBeCloseTo(15, 3);
    const top = Math.max(...str[1]!.faces.flat().map((p) => p.z));
    expect(top).toBeCloseTo(Math.min(...tread.faces.flat().map((p) => p.z)), 3);
    expect(tread.materialId).not.toBe(str[1]!.materialId);
  });

  it(`${K}: s bočními schodnicemi – dva boční plechy, nášlapy mezi nimi, schodnice nad čarou předních hran`, () => {
    const f = stair();
    withType(f, 'bocni-schodnice');
    const all = solids(f);
    const ys = (k: string) =>
      all
        .find((x) => x.key === k)!
        .faces.flat()
        .map((p) => p.y);
    expect(Math.max(...ys('run:1:tread:1'))).toBeCloseTo(500 - 12, 3);
    expect(Math.max(...ys('run:1:stringer:2:1'))).toBeCloseTo(500, 3);
    expect(all.filter((x) => x.key.includes('stringer')).length).toBe(2 * 17);
  });

  it(`${K}: konzolové – jen nášlapy, stěna u okraje se naváže sama, bez stěny výstraha`, () => {
    const f = stair();
    f.line(vec(-500, 650), vec(6000, 650));
    const [typeId = ''] = f.run('stairType.create', { from: 'konzolove' });
    const [id = ''] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      typeId,
    });
    const s = f.model.stairs[id]!;
    expect(s.wallId).not.toBeNull();
    const g = stairGeometry(f.model, s);
    if (typeof g === 'string') throw new Error(g);
    expect(stairSolids(g, s.width).every((x) => x.key.includes('tread') || x.key.startsWith('landing'))).toBe(
      true,
    );
    const q = f.editor.query('stair.list', { stairId: id });
    const wall =
      q.ok &&
      (q.data as { checks: { key: string; ok: boolean }[] }[])[0]?.checks.find((c) => c.key === 'wall');
    expect(wall && wall.ok).toBe(true);
    f.run('stair.update', { stairId: id, wallId: null });
    const q2 = f.editor.query('stair.list', { stairId: id });
    const w2 =
      q2.ok &&
      (q2.data as { checks: { key: string; ok: boolean }[] }[])[0]?.checks.find((c) => c.key === 'wall');
    expect(w2 && w2.ok).toBe(false);
  });

  it(`${K}: migrace 72 → 73 – středová schodnice = schodnicové, boční zůstává, schodiště bez stěny`, () => {
    const out = projectV72toV73({
      stairTypes: {
        a: { structure: 'stringers', stringers: { layout: 'center' } },
        b: { structure: 'stringers', stringers: { layout: 'sides' } },
      },
      stairs: { s: { id: 's' } },
    });
    expect((out['stairTypes'] as Record<string, { structure: string }>)['a']?.structure).toBe('carriage');
    expect((out['stairTypes'] as Record<string, { structure: string }>)['b']?.structure).toBe('stringers');
    expect(out['stairs']).toEqual({ s: { id: 's', wallId: null } });
  });
});

describe(`${K} 24: konstrukce v půdorysu`, () => {
  it(`${K} 24: boční schodnice plnou čarou, schodnice pod stupni skrytou čarou jen ve střední a jemné podrobnosti`, () => {
    const f = stair();
    const t = withType(f, 'bocni-schodnice');
    const s = allStairs(f.model)[0]!;
    const g = stairGeometry(f.model, s);
    if (typeof g === 'string') throw new Error(g);
    expect(structureLines(g, s.width, null).filter((l) => !l.hidden)).toHaveLength(4 * 17);
    f.run('stairType.update', { typeId: t, structure: 'carriage', stringers: { layout: 'center' } });
    const g2 = stairGeometry(f.model, allStairs(f.model)[0]!);
    if (typeof g2 === 'string') throw new Error(g2);
    expect(structureLines(g2, s.width, null).every((l) => l.hidden)).toBe(true);
  });
});

describe(`${K}: scéna schodiste-konstrukce`, () => {
  it(`${K}: čtyři schodiště, každé jiná konstrukce, konzolové vetknuté do stěny`, async () => {
    const { buildSample, findSample } = await import('../samples/index.ts');
    const { sequentialIds } = await import('../ids/index.ts');
    const m = buildSample(findSample('schodiste-konstrukce')!, sequentialIds());
    const kinds = allStairs(m).map((s) => m.stairTypes[s.typeId]?.structure);
    expect(kinds).toEqual(['slab', 'carriage', 'cantilever', 'stringers']);
    expect(allStairs(m)[2]?.wallId).not.toBeNull();
  });
});
