// Připomínky uživatele k zábradlí 2026-12-02: úchopy konců (prodloužit / zkrátit), vršek sloupku podle madla,
// profily madla a sloupku, přesah madla na obou koncích, migrace 71 → 72.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { railingChecks } from './checks.ts';
import { allRailings, railingGeometry, type RailingGeometry } from './geometry.ts';
import { projectV71toV72 } from './project.ts';
import { railingSolids } from './solids.ts';

const K = 'katalog-schodiste';
const H = 3000 / 18;
const B = 296;

/** Rovné schodiště 18 × 166,7/296 z 1.NP do 2.NP se zábradlím vlevo (vymyšlená data). */
function stair(): Fixture & { rid: string; tid: string } {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
    railings: 'left',
  });
  const r = allRailings(f.model)[0]!;
  return Object.assign(f, { rid: r.id, tid: r.typeId });
}

function geo(f: Fixture): RailingGeometry {
  const r = allRailings(f.model)[0];
  const g = r && railingGeometry(f.model, r);
  if (!g || typeof g === 'string') throw new Error(String(g));
  return g;
}

describe(`${K} 30: úchopy konců – prodloužit a zkrátit i po schodišti`, () => {
  it(`${K} 30: konec za posledním stupněm prodlouží trasu ve sklonu, začátek dovnitř ji zkrátí`, () => {
    const f = stair();
    const end = geo(f).path[geo(f).path.length - 1]!;
    f.run('railing.setEnd', { railingId: f.rid, end: 'end', point: vec(end.x + B, 450) });
    expect(f.model.railings[f.rid]?.extendEnd).toBe(B);
    const e2 = geo(f).path[geo(f).path.length - 1]!;
    expect([e2.x, e2.z]).toEqual([expect.closeTo(end.x + B, 3), expect.closeTo(end.z + H, 3)]);
    f.run('railing.setEnd', { railingId: f.rid, end: 'start', point: vec(2 * B, 450) });
    expect(f.model.railings[f.rid]?.extendStart).toBe(-2 * B);
    expect(geo(f).path[0]?.x).toBeCloseTo(2 * B, 3);
    // Sloupky na zkrácené části zmizí, ostatní zůstanou na stupních.
    expect(
      geo(f)
        .parts.bars.filter((b) => b.kind === 'post')
        .every((b) => b.a.x > 2 * B),
    ).toBe(true);
  });

  it(`${K} 30: hrana desky – úchop konce zkrátí poslední hranu`, () => {
    const f = fixture();
    const slabType = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'floor')!;
    const [slabId = ''] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: slabType.id,
      rect: { a: vec(0, 0), b: vec(3000, 2000) },
      topOffset: 0,
    });
    const [rid = ''] = f.run('railing.create', { segments: [{ kind: 'slab-edge', slabId, from: 0, to: 2 }] });
    const g = railingGeometry(f.model, f.model.railings[rid]!) as RailingGeometry;
    const last = g.path[g.path.length - 1]!;
    const prev = g.path[g.path.length - 2]!;
    const mid = vec((last.x + prev.x) / 2, (last.y + prev.y) / 2);
    f.run('railing.setEnd', { railingId: rid, end: 'end', point: mid });
    const g2 = railingGeometry(f.model, f.model.railings[rid]!) as RailingGeometry;
    expect(g2.lengths.plan).toBeCloseTo(g.lengths.plan - Math.hypot(last.x - mid.x, last.y - mid.y), 0);
  });
});

describe(`${K} 32: sloupek, madlo a přesah`, () => {
  it(`${K} 32: vršek sloupku na rameni je seříznutý podle madla (sklon h / b)`, () => {
    const f = stair();
    const post = geo(f).parts.bars.find((b) => b.kind === 'post')!;
    const solid = railingSolids({ ...geo(f).parts, bars: [post], panels: [] })[0]!;
    const top = solid.faces.flat().filter((p) => p.z > post.a.z + 100);
    const zs = top.map((p) => p.z);
    // Jekl 40 podél trasy: vršek stoupá o 40 × h / b.
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo((40 * H) / B, 3);
  });

  it(`${K} 32: profily – dřevěné hranaté madlo a trubkový sloupek s rozměry a materiálem z nabídky`, () => {
    const f = stair();
    f.run('railingType.setProfile', { typeId: f.tid, part: 'rail', profile: 'wood-rect' });
    f.run('railingType.setProfile', { typeId: f.tid, part: 'post', profile: 'round-tube' });
    const t = f.model.railingTypes[f.tid]!;
    const wood = Object.values(f.model.materials).find((m) => m.source?.itemId === 'wood')!;
    expect([t.topRail.width, t.topRail.depth, t.topRail.materialId]).toEqual([60, 40, wood.id]);
    expect([t.posts.profile, t.posts.width]).toEqual(['round-tube', 42]);
    const post = geo(f).parts.bars.find((b) => b.kind === 'post')!;
    expect(post.round).toBe(true);
    const q = f.editor.query('railingProfile.list', {});
    expect(q.ok && (q.data as { rail: unknown[] }).rail.length).toBe(6);
  });

  it(`${K} 32: přesah madla zvlášť na začátku a na konci (typ i instance) s kontrolou ČSN 73 4130`, () => {
    const f = stair();
    f.run('railingType.update', { typeId: f.tid, extensionStart: 0, extensionEnd: 300 });
    const c = (k: string) => railingChecks(geo(f)).find((x) => x.key === k)?.ok;
    expect([c('extensionStart'), c('extensionEnd')]).toEqual([false, true]);
    expect(geo(f).extension).toEqual([0, 300]);
    f.run('railing.update', { railingId: f.rid, extensionStart: 200 });
    expect(geo(f).extension).toEqual([200, 300]);
    expect(c('extensionStart')).toBe(true);
    const rail = geo(f).parts.rail;
    expect(rail[0]?.x).toBeCloseTo(-200, 3);
  });

  it(`${K} S3: migrace 71 → 72 – přesah na oba konce z dosavadního, profil sloupku jekl, konce beze změny`, () => {
    const out = projectV71toV72({
      railingTypes: { t: { id: 't', extension: 250, posts: { width: 40 } } },
      railings: { r: { id: 'r' } },
    });
    expect(out['railingTypes']).toEqual({
      t: { id: 't', extensionStart: 250, extensionEnd: 250, posts: { profile: 'rect-tube', width: 40 } },
    });
    expect(out['railings']).toEqual({
      r: { id: 'r', extensionStart: null, extensionEnd: null, extendStart: 0, extendEnd: 0 },
    });
  });
});

describe(`${K}: scéna zabradli-upravy`, () => {
  it(`${K}: scéna – dřevěné madlo na ploché oceli z boku (osa za okrajem), přesah 300 / 0, prodloužený konec`, async () => {
    const { buildSample, findSample } = await import('../samples/index.ts');
    const { sequentialIds } = await import('../ids/index.ts');
    const m = buildSample(findSample('zabradli-upravy')!, sequentialIds());
    const gs = allRailings(m).map((r) => [r, railingGeometry(m, r)] as const);
    const wood = gs.find(([r]) => m.railingTypes[r.typeId]?.posts.profile === 'flat')!;
    const g = wood[1] as RailingGeometry;
    // Rameno šířky 1200 v ose y = 1800: levý okraj 2400, plochá ocel 10 napříč → osa 2400 + 5 + 10.
    expect(g.path[0]?.y).toBeCloseTo(2415, 6);
    expect(g.extension).toEqual([300, 0]);
    const steel = gs.find(([r]) => r.extendEnd === 300)!;
    expect(steel).toBeDefined();
  });
});
