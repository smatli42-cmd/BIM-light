import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { sectionPickAt, sectionPickBox, sectionShapes } from './pick.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { Section } from './types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';

const v = (x: number, y: number) => ({ x, y });

/** Stěna podél x, strop nad ní, okno ve stěně a stěna za rovinou; řez napříč v x = 3000 (pohled k −x). */
function scene(f: Fixture) {
  const wall = f.line(v(0, 0), v(6000, 0));
  const back = f.line(v(0, 0), v(0, 4000));
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const [slab] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: v(0, -1000), b: v(6000, 4000) },
    topOffset: 3000,
  });
  const [win] = f.run('opening.create', { wallId: wall, offset: 2500, width: 1000, sill: 900, height: 1200 });
  const [id] = f.run('section.create', { start: v(3000, -2000), end: v(3000, 5000) });
  const s = f.model.sections[id as string] as Section;
  return { wall, back, slab: slab as string, win: win as string, s };
}

describe('pravidla-interakce / Výběr v okně řezu (pokyn uživatele 2026-11-27)', () => {
  // Stavba celého domu příkazy trvá několik sekund – patří do přípravy, ne do času testu.
  let house: Model;
  beforeAll(() => {
    house = buildSample(findSample('dum')!, sequentialIds());
  });
  it('pravidla-interakce / výběr v řezu: klik na řezanou stěnu, strop a otvor vybere prvek pod kurzorem', () => {
    const f = fixture();
    const { wall, slab, win, s } = scene(f);
    // Stěna je v u = 2000 (y = 0 od startu y = −2000), tloušťka do y < 0 nebo > 0.
    const u = 2000;
    expect(sectionPickAt(f.model, s, v(u + 1, 500), 50)[0]).toBe(wall);
    expect(sectionPickAt(f.model, s, v(u + 1, 1500), 50)[0]).toBe(win);
    expect(sectionPickAt(f.model, s, v(4000, 2900), 20)[0]).toBe(slab);
  });

  it('pravidla-interakce / výběr v řezu: stěna za rovinou (pohledová plocha) jde vybrat, řezaná má přednost', () => {
    const f = fixture();
    const { back, slab, s } = scene(f);
    const hits = sectionPickAt(f.model, s, v(4500, 1500), 20);
    expect(hits).toContain(back);
    expect(hits).not.toContain(slab);
  });

  it('Rozhodl Code 154 / výběr v řezu (fronta K5b-3): přesný zásah zadního prvku má přednost před předním jen v toleranci', () => {
    const f = fixture();
    const { wall, back, s } = scene(f);
    const cut = sectionShapes(f.model, s).find((x) => x.id === wall && x.depth === -1);
    const right = Math.max(...(cut?.shapes ?? []).flatMap((sh) => sh.outer.map((q) => q.x)));
    // 10 mm vedle řezané stěny: tolerance 50 ji chytí, bod ale leží přesně v zadní stěně.
    expect(sectionPickAt(f.model, s, v(right + 10, 500), 50).slice(0, 2)).toEqual([back, wall]);
    // Uvnitř řezané stěny vyhrává ona, i když je zadní stěna za ní.
    expect(sectionPickAt(f.model, s, v(right - 10, 500), 50)[0]).toBe(wall);
    // Mimo obojí rozhoduje jen tolerance.
    expect(sectionPickAt(f.model, s, v(right - 10, -20), 50)[0]).toBe(wall);
  });

  it('pravidla-interakce / rámeček: zleva doprava jen celé prvky, zprava doleva i protnuté', () => {
    const f = fixture();
    const { wall, slab, s } = scene(f);
    const window = sectionPickBox(f.model, s, v(1500, -100), v(2600, 3100), false);
    expect(window).toContain(wall);
    expect(window).not.toContain(slab);
    const crossing = sectionPickBox(f.model, s, v(1500, -100), v(2600, 3100), true);
    expect(crossing).toContain(slab);
  });
  it('hlášení uživatele / výběr v řezu: klik kamkoli do řezané stěny ukázkového domu ji vybere (horní, střední, dolní třetina)', () => {
    // Chyba: okno za rovinou řezu bralo hloubku řezané stěny a překrylo její plochu (klik vybral okno).
    // Jen řezy: pohled žádnou stěnu neřeže (depth < 0), jeho plochy by se počítaly zbytečně.
    let clicks = 0;
    for (const s of Object.values(house.sections).filter((x) => x.kind === 'section')) {
      const shapes = sectionShapes(house, s);
      const walls = shapes.filter((x) => x.category === 'wall' && x.depth < 0);
      // Proříznutý trám (pozednice krovu na zdi) má při výběru přednost (STAV-strechy, výběr v řezu).
      const beams = shapes.filter((x) => x.category === 'beam' && x.depth < 0).flatMap((x) => x.shapes);
      const inBeam = (q: Vec2) => beams.some((b) => pointInPolygon(q, b.outer));
      for (const w of walls)
        for (const sh of w.shapes) {
          const xs = sh.outer.map((q) => q.x);
          const ys = sh.outer.map((q) => q.y);
          const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
          for (const fy of [0.15, 0.5, 0.85])
            for (const fx of [0.25, 0.5, 0.75]) {
              const q = v(x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy);
              if (!pointInPolygon(q, sh.outer) || sh.holes.some((h) => pointInPolygon(q, h)) || inBeam(q))
                continue;
              clicks++;
              expect([s.name, sectionPickAt(house, s, q, 20)[0]]).toEqual([s.name, w.id]);
            }
        }
    }
    expect(clicks).toBeGreaterThan(100);
  });

  it('hlášení uživatele / výběr v řezu: okno za rovinou řezu nepřekryje řezanou stěnu, sám jde vybrat ve své hloubce', () => {
    const f = fixture();
    const { wall, win, s } = scene(f);
    // Řez posunutý mimo okno (okno 2500–3500 podél stěny, řez v x = 4000, pohled k −x): okno je za rovinou.
    f.run('section.update', { sectionId: s.id, start: v(4000, -2000), end: v(4000, 5000) });
    const s2 = f.model.sections[s.id] as Section;
    const [sh] = sectionShapes(f.model, s2).filter((x) => x.id === win);
    expect(sh?.depth).toBeGreaterThan(0);
    expect(sectionPickAt(f.model, s2, v(2001, 1500), 20)[0]).toBe(wall);
    const o = sh?.shapes[0]?.outer ?? [];
    const mid = v((Math.min(...o.map((q) => q.x)) + Math.max(...o.map((q) => q.x))) / 2, 1500);
    expect(sectionPickAt(f.model, s2, mid, 0)).toContain(win);
  });
});
