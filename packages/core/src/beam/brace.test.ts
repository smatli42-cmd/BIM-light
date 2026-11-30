// Pokyn uživatele 2026-11-30: „rozměry pásku budou určovány výškou spodní hrany pásku napojené na sloupek od
// podlahy a úhlem“ – výpočet pásku, chyby zadání, přepočet a migrace 53 → 54.
import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { braceResult } from './brace.ts';
import { projectV53toV54 } from './migrate-v53.ts';
import { beamSolid } from './geometry.ts';

const P = 'pokyn uživatele 2026-11-30 / pásek';

/** Vaznice v ose y = 2000 (horní líc 2900, průřez 160/200 → spodní líc 2700), sloupek 140 v x = 3000. */
function stolice(postX = 3000) {
  const f = beamProject();
  const purlin = f.beam({
    role: 'purlin',
    start: { x: 0, y: 2000, z: 2900 },
    end: { x: 10000, y: 2000, z: 2900 },
    vAlign: 'top',
  });
  const [post] = f.run('beam.post', { storeyId: f.storeyId, point: { x: postX, y: 2000 }, topId: purlin });
  return { ...f, purlin, post: post as string };
}

describe(`${P}: zadání výškou napojení na sloupek od podlahy a úhlem`, () => {
  it(`${P}: spodní hrana pásku protne líc sloupku v zadané výšce nad podlahou`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin, footHeight: 1700, angle: 40 });
    const b = f.get(id as string);
    // Nejnižší bod tělesa pásku (zakončeného k líci sloupku) je spodní hrana v místě napojení.
    const low = Math.min(
      ...beamSolid(f.ed.model, b)
        .faces.flat()
        .map((p) => p.z),
    );
    expect(Math.round(low)).toBe(1700);
    expect(b.start.x).toBe(3070);
  });

  it(`${P}: horní konec se dopočítá ke spodnímu líci vaznice, délka a spoj jsou výsledek (beam.list)`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin });
    const b = f.get(id as string);
    expect(b.end.z).toBe(2700);
    // Výchozí 1800 a 45°: osa na líci 1884,9, převýšení 815,1 → spoj 885,1 od osy sloupku, délka 1152,8.
    expect(braceResult(f.ed.model, b)).toEqual({ arm: 885.1, length: 1152.8 });
  });

  it(`${P}: pásek, který vaznici nezasáhne, příkaz odmítne (ne nesmyslná geometrie)`, () => {
    const f = stolice();
    const run = (p: Record<string, unknown>) =>
      f.ed.execute('beam.brace', { postId: f.post, purlinId: f.purlin, ...p });
    const high = run({ footHeight: 2650 });
    expect(high.ok).toBe(false);
    if (!high.ok) expect(high.error.message).toContain('vaznici nezasáhne');
    expect(run({ footHeight: -100 }).ok).toBe(false);
    // Sloupek 300 mm od čela vaznice: pásek k čelu (side −1) by mířil za konec vaznice.
    const g = stolice(300);
    const out = g.ed.execute('beam.brace', { postId: g.post, purlinId: g.purlin, side: -1 });
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error.message).toContain('za konec vaznice');
    expect(
      g.ed.execute('beam.brace', {
        postId: g.post,
        purlinId: g.purlin,
        side: -1,
        angle: 70,
        footHeight: 2000,
      }).ok,
    ).toBe(true);
  });

  it(`${P}: snížená vaznice, kterou pásek už nezasáhne → pásek zůstane, výsledek hlásí chybu`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin });
    const before = f.get(id as string);
    f.run('beam.move', { beamIds: [f.purlin], vector: { x: 0, y: 0, z: -900 } });
    const after = f.get(id as string);
    expect(after.end).toEqual(before.end);
    expect(braceResult(f.ed.model, after)).toMatchObject({ error: expect.stringContaining('nezasáhne') });
    expect(f.ed.execute('beam.setBrace', { beamIds: [id], angle: 50 }).ok).toBe(false);
    f.run('beam.setBrace', { beamIds: [id], footHeight: 900 });
    expect(f.get(id as string).end.z).toBe(1800);
  });
});

describe(`${P}: migrace 53 → 54`, () => {
  it(`${P} / základ 9: uložené arm se převede na footHeight z osy pásku (geometrie se nemění)`, () => {
    const data = {
      storeys: { s1: { elevation: 3000 } },
      beamTypes: { t: { height: 120 } },
      elements: {
        post: { category: 'beam', storeyId: 's1' },
        b: {
          category: 'beam',
          storeyId: 's1',
          typeId: 't',
          start: { x: 3070, y: 2000, z: 1970 },
          place: { kind: 'brace', postId: 'post', purlinId: 'p', side: 1, angle: 45, arm: 800 },
        },
        w: { category: 'wall' },
      },
    };
    const out = projectV53toV54(data) as typeof data;
    expect(out.elements.b.place).toEqual({
      kind: 'brace',
      postId: 'post',
      purlinId: 'p',
      side: 1,
      angle: 45,
      footHeight: 1885.1,
    });
    expect(out.elements.w).toBe(data.elements.w);
  });
});
