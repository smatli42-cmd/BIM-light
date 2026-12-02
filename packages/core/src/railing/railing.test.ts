import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { railingChecks } from './checks.ts';
import { allRailings, railingGeometry, type RailingGeometry } from './geometry.ts';
import { projectV69toV70, projectV70toV71 } from './project.ts';
import { railingSolids } from './solids.ts';
import type { Railing } from './types.ts';

const K = 'katalog-schodiste';

/** 1.NP s podlahou 0 a 2.NP ve 3000 (vymyšlená data). */
function house(): Fixture & { upper: string } {
  const f = fixture();
  const [upper = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  return Object.assign(f, { upper });
}

const geo = (f: Fixture, r: Railing | undefined): RailingGeometry => {
  const g = r && railingGeometry(f.model, r);
  if (!g || typeof g === 'string') throw new Error(String(g));
  return g;
};
const only = (f: Fixture) => geo(f, allRailings(f.model)[0]);

describe(`${K} 30–31: trasa zábradlí po schodišti`, () => {
  it(`${K} 30: rovné schodiště – trasa po levém okraji odsazená o 50, spodek přes přední hrany stupňů`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      width: 1000,
      railings: 'left',
    });
    const g = only(f);
    const p = g.path;
    // 18 × 166,7/296: první přední hrana (u = 0) ve výšce h, poslední v H.
    expect(p[0]).toMatchObject({ x: 0, y: 450 });
    expect(p[0]?.z).toBeCloseTo(3000 / 18, 3);
    const last = p[p.length - 1];
    expect(last?.x).toBeCloseTo(17 * 296, 3);
    expect(last?.z).toBeCloseTo(3000, 3);
    expect(p).toHaveLength(2);
  });

  it(`${K} 31: U s podestou – vnější strana vodorovně po podestě, plynulé zalomení jeden stupeň před ramenem`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'U-landing',
      origin: vec(0, 0),
      turn: 'left',
      width: 1000,
      gap: 100,
      railings: 'right',
    });
    const g = only(f);
    const zs = g.path.map((q) => Math.round(q.z));
    const landing = Math.round((3000 / 18) * 9);
    // Šikmo nahoru k podestě, po podestě vodorovně (dva lomy), zalomení o b = 296 před druhým ramenem.
    expect(zs.filter((z) => z === landing).length).toBeGreaterThanOrEqual(3);
    expect(zs[zs.length - 1]).toBe(3000);
    expect(g.pieces[0]?.stair).toBe(true);
    for (let i = 1; i < g.path.length; i++)
      expect(g.path[i]!.z).toBeGreaterThanOrEqual(g.path[i - 1]!.z - 0.01);
  });

  it(`${K} 31: výška podle volné hloubky – schodiště do 2.NP (≤ 3 m) 900, galerie nad 3 m 1000, nad 12 m 1100`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    expect(only(f).depth).toBeCloseTo(3000, 0);
    expect(only(f).height).toBe(900);
    const [high = ''] = f.run('storey.create', { name: 'Vyhlídka', elevation: 12500, height: 3000 });
    const [rid = ''] = f.run('railing.create', {
      storeyId: high,
      segments: [{ kind: 'free', points: [vec(0, 5000), vec(3000, 5000)] }],
    });
    expect(geo(f, f.model.railings[rid]).height).toBe(1100);
    f.run('railing.update', { railingId: rid, baseOffset: -7000 });
    expect(geo(f, f.model.railings[rid]).height).toBe(1000);
    f.run('railing.update', { railingId: rid, height: 1200 });
    const g = geo(f, f.model.railings[rid]);
    expect([g.height, g.requiredHeight]).toEqual([1200, 1000]);
  });
});

describe(`${K} 30, 32: hrana desky, volná trasa, díly`, () => {
  it(`${K} 30: hrana desky balkonu – trasa po třech hranách obrysu, odsazená dovnitř, na horním líci`, () => {
    const f = house();
    const slabType = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'floor')!;
    const [slab = ''] = f.run('slab.create', {
      storeyId: f.upper,
      typeId: slabType.id,
      rect: { a: vec(0, 0), b: vec(3000, 1500) },
      topOffset: 0,
    });
    const outline = (f.model.elements[slab] as unknown as { outline: { x: number; y: number }[] }).outline;
    const i0 = outline.findIndex((p) => p.x === 3000 && p.y === 0);
    const [rid = ''] = f.run('railing.create', {
      segments: [{ kind: 'slab-edge', slabId: slab, from: i0, to: (i0 + 3) % 4 }],
    });
    const r = f.model.railings[rid];
    expect(r?.storeyId).toBe(f.upper);
    const g = geo(f, r);
    expect(g.path.map((p) => [Math.round(p.x), Math.round(p.y), p.z])).toEqual(
      [
        [2950, 0, 3000],
        [2950, 1450, 3000],
        [0, 1450, 3000],
        [0, 0, 3000],
      ].map(([x, y, z], k) => (k === 3 ? [50, 0, z] : k === 2 ? [50, 1450, z] : [x, y, z])),
    );
    // Volná hloubka 3000 (terén ±0, deska pod balkonem není) → snížená výška 900.
    expect([Math.round(g.depth), g.height]).toEqual([3000, 900]);
    expect(g.parts.posts.length).toBeGreaterThanOrEqual(4);
  });

  it(`${K} 32: sloupky na začátku, v lomu a konci, rozteč ≤ 1200; pruty se světlou mezerou ≤ 110`, () => {
    const f = house();
    const [rid = ''] = f.run('railing.create', {
      storeyId: f.upper,
      segments: [{ kind: 'free', points: [vec(0, 0), vec(3000, 0), vec(3000, 1000)] }],
    });
    const g = geo(f, f.model.railings[rid]);
    expect(g.parts.posts.map(Math.round)).toEqual([0, 1000, 2000, 3000, 4000]);
    const bars = g.parts.bars.filter((b) => b.kind === 'bar');
    const xs = bars
      .filter((b) => b.a.y === 0)
      .map((b) => b.a.x)
      .sort((a, b) => a - b);
    const post = (a: number, b: number) => g.parts.posts.some((s) => s > a && s < b);
    for (let i = 1; i < xs.length; i++)
      if (!post(xs[i - 1]!, xs[i]!)) expect(xs[i]! - xs[i - 1]! - 16).toBeLessThanOrEqual(110.01);
    expect(railingChecks(g).every((c) => c.ok)).toBe(true);
    const solids = railingSolids(g.parts);
    expect(solids.length).toBe(g.parts.bars.length);
    for (const s of solids) expect(s.faces.length).toBeGreaterThanOrEqual(6);
  });

  it(`${K} 33: kontroly – lanka lezitelná, nízká výška, velká mezera prutů, krátký přesah madla`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    const r = allRailings(f.model)[0]!;
    const [tid = ''] = f.run('railingType.create', { from: 'ocel-lanka', extension: 100 });
    f.run('railing.update', { railingId: r.id, typeId: tid, height: 800 });
    const bad = (k: string) => !railingChecks(only(f)).find((c) => c.key === k)?.ok;
    expect(bad('climb')).toBe(true);
    expect(bad('height')).toBe(true);
    expect(bad('extension')).toBe(true);
    f.run('railingType.update', { typeId: tid, infill: { kind: 'bars', spacing: 150 } });
    expect(bad('gap')).toBe(true);
    expect(bad('climb')).toBe(false);
  });
});

describe(`${K} 30, 15: vazba na hostitele`, () => {
  it(`${K} 30: zábradlí jde za schodištěm, se smazaným schodištěm zmizí; schodiště bez zábradlí hlásí výstrahu`, () => {
    const f = house();
    const [sid = '', rid = ''] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    f.run('stair.update', { stairId: sid, width: 1200 });
    expect(only(f).path[0]?.y).toBeCloseTo(550, 3);
    f.run('railing.delete', { railingIds: [rid] });
    const q = f.editor.query('stair.list', { stairId: sid });
    const s = q.ok ? (q.data as { checks: { key: string; ok: boolean }[] }[])[0] : undefined;
    expect(s?.checks.find((c) => c.key === 'railing')?.ok).toBe(false);
    f.run('railing.createOnStair', { stairId: sid, side: 'both' });
    expect(allRailings(f.model)).toHaveLength(2);
    f.run('stair.delete', { stairIds: [sid] });
    expect(allRailings(f.model)).toHaveLength(0);
  });

  it(`${K} S3: migrace 69 → 70 doplní prázdná zábradlí, typy a pravidla`, () => {
    expect(projectV69toV70({ a: 1 })).toEqual({ a: 1, railings: {}, railingTypes: {}, railingRules: {} });
  });
});

describe(`${K} 32: sloupky na stupních (připomínka uživatele 2026-12-02)`, () => {
  it(`${K} 32: rovné schodiště – každý sloupek na rameni stojí na nášlapu, na všech stupních uprostřed, rozteč ≤ 1200`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    const g = only(f);
    const posts = g.parts.bars.filter((b) => b.kind === 'post');
    const h = 3000 / 18;
    // 296 mm po půdorysu, 341 po sklonu → sloupek na každém 3. stupni: 1, 4, 7, 10, 13, 16 a poslední 17.
    expect(posts.map((p) => Math.round(p.a.x))).toEqual(
      [1, 4, 7, 10, 13, 16, 17].map((k) => Math.round((k - 0.5) * 296)),
    );
    for (const p of posts) {
      const k = Math.floor(p.a.x / 296) + 1;
      expect(p.a.z).toBeCloseTo(k * h, 6);
    }
  });

  it(`${K} 32: kotvení z boku – sloupek sahá pod nášlap o délku kotvení; u přední hrany stupně`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    const r = allRailings(f.model)[0]!;
    f.run('railingType.update', {
      typeId: r.typeId,
      posts: { mount: 'side', onTread: 'front', anchor: 200 },
    });
    const post = only(f).parts.bars.find((b) => b.kind === 'post')!;
    expect(post.a.x).toBeCloseTo(0.2 * 296, 6);
    expect(post.a.z).toBeCloseTo(3000 / 18 - 200, 6);
  });

  it(`${K} 32: U s podestou – sloupky v rozích podesty stojí na podestě`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'U-landing',
      origin: vec(0, 0),
      turn: 'left',
      width: 1000,
      gap: 100,
      railings: 'right',
    });
    const landing = (3000 / 18) * 9;
    const g = only(f);
    const onLanding = g.parts.bars.filter((b) => b.kind === 'post' && Math.abs(b.a.z - landing) < 0.01);
    expect(onLanding.length).toBeGreaterThanOrEqual(2);
    // Žádný sloupek nevisí: spodek je vždy výška nášlapu (násobek h) nebo podesty.
    for (const b of g.parts.bars.filter((x) => x.kind === 'post'))
      expect(Math.abs(b.a.z / (3000 / 18) - Math.round(b.a.z / (3000 / 18)))).toBeLessThan(1e-6);
  });

  it(`${K} S3: migrace 70 → 71 doplní kotvení a místo sloupku na stupni`, () => {
    const out = projectV70toV71({ railingTypes: { t: { id: 't', posts: { width: 40 } } } });
    expect(out['railingTypes']).toEqual({
      t: { id: 't', posts: { mount: 'top', onTread: 'middle', anchor: 150, width: 40 } },
    });
  });
});
