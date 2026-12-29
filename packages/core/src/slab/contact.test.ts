// Dotyk hrany desky se stěnou (návrh deska-sleduje-stěny 3.2 body 1–2, Rozhodl Code 2–5).
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { polygonArea } from './geometry.ts';
import { getSlab } from './queries.ts';

const typeNamed = (f: Fixture, name: string) =>
  Object.values(f.model.slabTypes).find((t) => t.name === name)!.id;
const rectSlab = (f: Fixture, a: Vec2, b: Vec2, extra: Record<string, unknown> = {}) =>
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: typeNamed(f, 'ŽB strop 250'),
    rect: { a, b },
    ...extra,
  })[0]!;
const links = (f: Fixture, id: string) =>
  (getSlab(f.model, id).edges ?? []).flatMap((e) => (e.link ? [e.link] : []));

describe('navrh-deska-sleduje-steny / 3.2 bod 1: dotyk v půdorysu', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 1: dotyk jen v bodě (roh stěny) vazbu nedělá', () => {
    const f = fixture();
    room(f);
    expect(links(f, rectSlab(f, vec(4300, 3300), vec(5000, 4000)))).toEqual([]);
  });

  it('navrh-deska-sleduje-steny / Rozhodl Code 3: překryv po délce pod 100 mm = dotyk v bodě, od 100 mm vazba', () => {
    const f = fixture();
    const [, , right] = room(f);
    // Vnější líc pravé stěny je x = 4300 a končí v rohu y = 3300.
    expect(links(f, rectSlab(f, vec(4300, 3250), vec(5000, 4000)))).toEqual([]);
    expect(links(f, rectSlab(f, vec(4300, 3150), vec(5000, 4000)))).toMatchObject([
      { wallIds: [right], reference: 'face' },
    ]);
  });

  it('navrh-deska-sleduje-steny / Rozhodl Code 3: hrana kratší než 100 mm celá na stěně se naváže', () => {
    const f = fixture();
    room(f);
    expect(links(f, rectSlab(f, vec(4300, 1000), vec(5000, 1080)))).toHaveLength(1);
  });

  it('navrh-deska-sleduje-steny / 3.1: reference vůči desce – vnější líc, osa, uvnitř tloušťky (osa + odsazení)', () => {
    const f = fixture();
    room(f);
    const outer = rectSlab(f, vec(-300, -300), vec(4300, 3300));
    expect(links(f, outer).map((l) => l.reference)).toEqual([
      'outerFace',
      'outerFace',
      'outerFace',
      'outerFace',
    ]);
    const axis = rectSlab(f, vec(-150, -150), vec(4150, 3150));
    expect(links(f, axis).map((l) => [l.reference, Math.round(l.offset)])).toEqual(
      Array(4).fill(['axis', 0]),
    );
    const inside = rectSlab(f, vec(-100, -100), vec(4100, 3100));
    expect(links(f, inside).map((l) => [l.reference, Math.round(l.offset)])).toEqual(
      Array(4).fill(['axis', 50]),
    );
  });

  it('navrh-deska-sleduje-steny / 3.1: hrana na hranici nosného jádra = reference core', () => {
    const f = fixture();
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Obvodová zateplená 465'),
      a: vec(0, 0),
      b: vec(4000, 3000),
    });
    // Vnitřní omítka 15 mm: líc jádra je o 15 mm dál od místnosti (jako D2 „boundary core“).
    expect(links(f, rectSlab(f, vec(-15, -15), vec(4015, 3015))).map((l) => l.reference)).toEqual(
      Array(4).fill('core'),
    );
  });
});

describe('navrh-deska-sleduje-steny / 3.2 bod 2: dotyk svisle', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 2: deska vysoko nad stěnami se nenaváže, strop na koruně stěn ano', () => {
    const f = fixture();
    room(f);
    const h = f.model.storeys[f.storeyId]!.height;
    expect(links(f, rectSlab(f, vec(0, 0), vec(4000, 3000), { topOffset: h + 5000 }))).toEqual([]);
    expect(links(f, rectSlab(f, vec(0, 0), vec(4000, 3000), { topOffset: h }))).toHaveLength(4);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 2: nosná deska pod skladbou podlahy nese stěny (spodek sjede k desce)', () => {
    const f = fixture();
    room(f);
    // ŽB strop výchozí horní líc −150 (pod skladbou podlahy), stěna stojí na čisté podlaze ±0.
    expect(links(f, rectSlab(f, vec(0, 0), vec(4000, 3000)))).toHaveLength(4);
  });
});

describe('navrh-deska-sleduje-steny / 3.1: oblouková stěna (základ 23)', () => {
  it('navrh-deska-sleduje-steny / 3.1: obrys po oblouku dá jednu obloukovou hranu, která jde se stěnou', () => {
    const f = fixture();
    const ax = { referenceLine: 'axis' };
    const line = f.line(vec(0, 0), vec(4000, 0), ax);
    const arc = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(4000, 0), end: vec(0, 0), bulge: 1 },
      referenceLine: 'axis',
    })[0]!;
    const [s] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: typeNamed(f, 'ŽB strop 250'),
      walls: { wallIds: [line, arc] },
    });
    // Nový obrys stejného tvaru: vazby určí jen dotyk.
    f.run('slab.setOutline', { slabId: s!, outline: getSlab(f.model, s!).outline });
    const edges = getSlab(f.model, s!).edges!;
    expect(edges).toHaveLength(2);
    expect(edges.map((e) => e.link?.wallIds[0])).toEqual([line, arc]);
    expect(edges[1]!.segments).toBeGreaterThan(8);
    const area = polygonArea(getSlab(f.model, s!).outline);
    f.run('wall.move', { wallIds: [line], vector: vec(0, -500) });
    expect(Math.round(Math.min(...getSlab(f.model, s!).outline.map((p) => p.y)))).toBe(-350);
    expect(polygonArea(getSlab(f.model, s!).outline)).toBeGreaterThan(area);
  });

  it('kontrola DS1a: odpojený oblouk se rozpadne na úsečky – posun sousední stěny ho nezploští', () => {
    const f = fixture();
    const ax = { referenceLine: 'axis' };
    const line = f.line(vec(0, 0), vec(4000, 0), ax);
    const arc = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(4000, 0), end: vec(0, 0), bulge: 1 },
      referenceLine: 'axis',
    })[0]!;
    const [s] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: typeNamed(f, 'ŽB strop 250'),
      walls: { wallIds: [line, arc] },
    });
    const n = getSlab(f.model, s!).outline.length;
    f.run('slab.setEdgeLink', { slabId: s!, edge: 1, wallId: null });
    expect(getSlab(f.model, s!).edges).toHaveLength(n);
    f.run('wall.move', { wallIds: [line], vector: vec(0, -500) });
    expect(getSlab(f.model, s!).outline).toHaveLength(n);
    expect(getSlab(f.model, s!).edges!.filter((e) => e.detached)).toHaveLength(n - 1);
  });
});

describe('zkušební stavby 6-8: podlaha ve druhém podlaží nad stejnými stěnami', () => {
  const twoStoreys = (typeName: string, topOffset: number) => {
    const f = fixture();
    const walls = (storeyId: string) => {
      const type = f.type('Zdivo 300');
      const from = Object.keys(f.model.elements).length;
      f.run('wall.rectangle', { storeyId, typeId: type, a: vec(0, 0), b: vec(9000, 7000) });
      return Object.values(f.model.elements)
        .slice(from)
        .map((w) => w.id);
    };
    const lower = walls(f.storeyId);
    const upperId = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0]!;
    const upper = walls(upperId);
    const id = f.run('slab.create', {
      storeyId: upperId,
      typeId: typeNamed(f, typeName),
      rect: { a: vec(0, 0), b: vec(9000, 7000) },
      topOffset,
    })[0]!;
    return { f, id, lower, upper };
  };
  it('podlaha se naváže na stěny svého podlaží a jde s nimi', () => {
    const { f, id, upper } = twoStoreys('Podlaha anhydrit 150', 0);
    expect(
      links(f, id)
        .flatMap((l) => l.wallIds)
        .sort(),
    ).toEqual([...upper].sort());
  });

  it('nosná deska leží na stěnách pod sebou, vazba zůstává na nich', () => {
    const { f, id, lower } = twoStoreys('ŽB strop 250', -150);
    expect(
      links(f, id)
        .flatMap((l) => l.wallIds)
        .sort(),
    ).toEqual([...lower].sort());
  });
});
