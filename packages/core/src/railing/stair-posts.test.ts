// Sloupky zábradlí na stupních (připomínka uživatele 2026-12-02) – vyčleněno z railing.test.ts (velikost).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allRailings, railingGeometry, type RailingGeometry } from './geometry.ts';
import { projectV70toV71 } from './project.ts';
import { stairSide } from './stair-side.ts';
import { stairTreadPosts } from './stair-posts.ts';
import { stairGeometry } from '../stair/geometry.ts';

const K = 'katalog-schodiste';

/** 1.NP a 2.NP ve 3000 (vymyšlená data). */
function house(): Fixture {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  return f;
}

function only(f: Fixture): RailingGeometry {
  const r = allRailings(f.model)[0];
  const g = r && railingGeometry(f.model, r);
  if (!g || typeof g === 'string') throw new Error(String(g));
  return g;
}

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

describe(`${K} 32: kotvení z boku posune zábradlí za okraj schodiště (hlášení uživatele 2026-12-02)`, () => {
  it(`${K} 32: přepnutí na kotvení z boku – osa zábradlí je vně okraje ramene (o polovinu sloupku + 10 mm)`, () => {
    const f = house();
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    const r = allRailings(f.model)[0]!;
    expect(only(f).path[0]?.y).toBeCloseTo(450, 6);
    f.run('railingType.update', { typeId: r.typeId, posts: { mount: 'side' } });
    // Rameno šířky 1000 v ose y = 0: levý okraj y = 500, sloupek 40 → osa y = 500 + 20 + 10.
    expect(only(f).path[0]?.y).toBeCloseTo(530, 6);
    for (const p of only(f).parts.bars.filter((b) => b.kind === 'post')) expect(p.a.y).toBeCloseTo(530, 6);
  });
});

describe(`${K} 32: kotvení z boku k boku boční schodnice (STAV-schodiste 39, S5a)`, () => {
  it(`${K} 32: boční schodnice s odsazením – osa za vnějším lícem schodnice, kotvení od horní hrany schodnice`, () => {
    const f = house();
    const [typeId] = f.run('stairType.create', { from: 'bocni-schodnice' });
    f.run('stairType.update', { typeId, stringers: { inset: 40 } });
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      typeId,
      railings: 'left',
    });
    const r = allRailings(f.model)[0]!;
    f.run('railingType.update', {
      typeId: r.typeId,
      posts: { mount: 'side', onTread: 'front', anchor: 150 },
    });
    // Rameno 1000: levý okraj y = 500, schodnice odsazená o 40 → líc y = 460; sloupek 40 → osa 460 + 20 + 10.
    expect(only(f).path[0]?.y).toBeCloseTo(490, 6);
    const post = only(f).parts.bars.find((b) => b.kind === 'post')!;
    // Horní hrana schodnice u sloupku (0,2 b od přední hrany): h + 0,2 h + 60 nad nástupem; kotvení 150 pod ní.
    const h = 3000 / 18;
    expect(post.a.z).toBeCloseTo(h + 0.2 * h + 60 - 150, 6);
  });
});

describe(`${K} 32: zabíhavé stupně, sloupky pod madlem (fronta K1c-3)`, () => {
  const near = (p: Vec3, a: Vec3, b: Vec3) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return { d: Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t), z: a.z + t * (b.z - a.z) };
  };
  it.each([
    ['L-winders', 'line', 100],
    ['U-winders', 'line', 100],
    ['U-winders', 'line', 0],
    ['L-winders', 'zones', 100],
    ['U-winders', 'zones', 100],
    ['U-winders', 'zones', 0],
  ] as const)(
    `${K} 32: %s, stopa %s, zrcadlo %d – sloupky stojí pod madlem a pod čarou předních hran`,
    (shape, from, gap) => {
      const f = house();
      const [id] = f.run('stair.createPreset', {
        storeyId: f.storeyId,
        shape,
        origin: vec(0, 0),
        width: 1100,
        ...(shape === 'U-winders' && { gap }),
      });
      const zones = f.model.stairs[id as string]!.footprint;
      if (from === 'zones') f.run('stair.setFootprint', { stairId: id, zones });
      const s = f.model.stairs[id as string]!;
      expect(s.footprintFrom).toBe(from);
      const g = stairGeometry(f.model, s);
      if (typeof g === 'string') throw new Error(g);
      for (const side of ['left', 'right'] as const)
        for (const inset of [0, 50]) {
          const path = stairSide(g, s, side, inset);
          const posts = stairTreadPosts(g, s.width, side, inset, 'middle', 300);
          expect(posts.length).toBeGreaterThan(10);
          for (const x of posts) {
            const hit = path
              .slice(1)
              .map((b, i) => near({ ...x.p, z: x.z }, path[i]!, b))
              .filter((h) => h.d < 1)
              .sort((a, b) => Math.abs(a.z - x.z) - Math.abs(b.z - x.z))[0];
            // U bez zrcadla: vnitřní okraje obou ramen leží nad sebou – bere se ten ve výšce sloupku.
            if (!hit) throw new Error(`Sloupek ${side} ${inset} není pod madlem: ${x.p.x} ${x.p.y} ${x.z}`);
            // Čára předních hran vede nad nášlapem, nejvýš o jednu výšku stupně (stopa po zónách bere výšku
            // na okraji ramene, odsazená trasa se v lomu liší do 4 cm).
            const tol = from === 'zones' ? 40 : 1;
            expect(hit.z - x.z).toBeGreaterThan(-tol);
            expect(hit.z - x.z).toBeLessThan(g.steps.riser + tol);
          }
        }
    },
  );

  it(`${K} 32: vřetenové schodiště přes 360° – sloupek stojí na svém stupni i v druhé otáčce`, () => {
    const m = buildSample(findSample('schodiste-vretenove-450')!, sequentialIds());
    const s = Object.values(m.stairs)[0]!;
    const g = stairGeometry(m, s);
    if (typeof g === 'string') throw new Error(g);
    for (const side of ['left', 'right'] as const) {
      const posts = stairTreadPosts(g, s.width, side, 50, 'middle', 300);
      expect(posts).toHaveLength(g.layout.treads.length);
      posts.forEach((x, i) => {
        const tread = g.layout.treads[i]!;
        expect([side, i, pointInPolygon(x.p, tread.outline)]).toEqual([side, i, true]);
        expect(x.z).toBeCloseTo(tread.z, 3);
      });
    }
  });
});

describe('revize 2026-12-24 / RD-46: rameno bez stupně', () => {
  it('RD-46: dvě ramena a jen dvě výšky – výška sloupků je číslo (dřív zábradlí zmizelo z kresby i IFC)', () => {
    const f = house();
    f.run('stair.create', {
      storeyId: f.storeyId,
      points: [vec(1000, 6000), vec(2856, 6000), vec(2856, 6862), vec(1000, 6862)],
      height: 300,
      railings: 'left',
    });
    const posts = only(f).parts.bars.filter((b) => b.kind === 'post');
    expect(posts.length).toBeGreaterThan(1);
    expect(posts.filter((b) => !Number.isFinite(b.a.z + b.b.z))).toEqual([]);
  });
});
