// Sloupky zábradlí na stupních (připomínka uživatele 2026-12-02) – vyčleněno z railing.test.ts (velikost).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allRailings, railingGeometry, type RailingGeometry } from './geometry.ts';
import { projectV70toV71 } from './project.ts';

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
