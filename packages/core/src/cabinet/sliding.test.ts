// Posuvné dveře skříně (zadání koordinátora 2026-12-18, akceptační list v STAV-nabytek-atyp „Posuvné dveře“).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { legFindings, legsAt } from './legs.ts';
import { isSlideWing, wingIndex } from './sliding.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / posuvné dveře';

/** Šatní skříň 2000 × 2400 × 600, sokl 0, 4 police, dvoje dvířka; tloušťka desek 18. */
function scene(sliding: Record<string, unknown> = {}, plinth = 0) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 2400, depth: 600, plinth, shelves: 4, doors: 2 },
  });
  const cid = id as string;
  f.run('cabinet.setSliding', { cabinetId: cid, sliding });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const wings = () =>
    c()
      .boards.filter(isSlideWing)
      .sort((a, b) => wingIndex(a) - wingIndex(b));
  return { f, id: cid, c, wings };
}

const doors = (bs: readonly Board[]) => bs.filter((b) => b.role === 'door' && !isSlideWing(b));

describe(`${P}`, () => {
  it(`${P} 1: dvě křídla mezi boky po (1964 + 30) / 2 = 997 mm na různých kolejích, police za zónou`, () => {
    const { c, wings } = scene();
    const w = wings();
    expect(w).toHaveLength(2);
    expect(w.map((b) => b.length)).toEqual([997, 997]);
    expect(w[0]!.x).toBe(18);
    expect(w[1]!.x + w[1]!.length).toBe(2000 - 18);
    expect(w[0]!.y).not.toBe(w[1]!.y);
    // Zadní kolej = první křídlo; horní dvojitý profil 77,2 mm (Laguna) sahá od líce boku k y 78.
    expect(w[0]!.y).toBeGreaterThan(w[1]!.y);
    expect(doors(c().boards)).toHaveLength(0);
    const shelves = c().boards.filter((b) => b.role === 'shelfAdjustable' || b.role === 'shelfFixed');
    expect(shelves.length).toBeGreaterThan(0);
    for (const s of shelves) expect(s.y).toBeGreaterThanOrEqual(78);
    // Výška: dno a strop 18, světlá výška − 40 (Laguna, vozík RAMA): 12 dole a 28 nahoře.
    expect(w[0]!.width).toBe(2400 - 36 - 40);
  });

  it(`${P} 2: tři křídla na dvou kolejích – prostřední vpředu`, () => {
    const w = scene({ leaves: 3 }).wings();
    expect(w).toHaveLength(3);
    expect(w[1]!.y).toBeLessThan(w[0]!.y);
    expect(w[0]!.y).toBe(w[2]!.y);
  });

  it(`${P} 3: montáž před korpus – křídla přes celou šířku, korpus za nimi o mezeru vozíku`, () => {
    const { c, wings } = scene({ system: 'front' }, 80);
    const w = wings();
    expect(w[0]!.x).toBe(0);
    expect(w[1]!.x + w[1]!.length).toBe(2000);
    // Dvě desky 18, mezi nimi 12, od korpusu 8 (TopLine L): boky začínají na 56.
    const sides = c().boards.filter((b) => b.role === 'carcass' && b.orientation === 'side');
    expect(sides.length).toBe(2);
    for (const s of sides) expect(s.y).toBe(56);
    // Pojezd je na přední hraně stropu – strop o jeho šířku 16,5 ustoupí.
    expect(c().boards.find((b) => b.gen === 'strop' || b.name === 'strop')!.y).toBe(72.5);
  });

  it(`${P} 3b: zrcadlo – křídla jsou dílce role zrcadlo`, () => {
    const w = scene({ fill: 'mirror' }).wings();
    expect(w.every((b) => b.role === 'mirror')).toBe(true);
  });

  for (const fill of ['board', 'mirror'])
    it(`revize 2026-12-24 / RN-89: posuvné dveře (${fill}) před korpusem na nožkách – lišta za vodítkem pod dnem, nožka za ní`, () => {
      const { f, id, c, wings } = scene({ system: 'front', fill }, 100);
      f.run('cabinet.setCorpus', { cabinetId: id, plinth: 100, plinthStyle: 'legs' });
      const rail = c().boards.find((b) => b.gen === 'plinth')!;
      // Vodítko 46 mm pod dnem začíná na líci korpusu: deska 56 + 46, tenký rám 58 + 46.
      expect(rail.y).toBe(fill === 'board' ? 102 : 104);
      expect(wings()).toHaveLength(2);
      const legs = legsAt(c())!;
      const front = legs.points.filter((q) => q.row === 'front');
      for (const q of front) expect(q.y - legs.diameter / 2).toBeGreaterThanOrEqual(rail.y + rail.thickness);
      expect(legFindings(c())).toEqual([]);
    });

  it('revize 2026-12-24 / RN-89: posuvné dveře mezi boky – lišta dál 50 mm za lícem korpusu', () => {
    const { f, id, c } = scene();
    f.run('cabinet.setCorpus', { cabinetId: id, plinth: 100, plinthStyle: 'legs' });
    expect(c().boards.find((b) => b.gen === 'plinth')!.y).toBe(50);
    expect(legFindings(c())).toEqual([]);
  });

  it(`${P} 7: sliding null vrátí dvířka přihrádek`, () => {
    const { f, id, c, wings } = scene();
    f.run('cabinet.setSliding', { cabinetId: id, sliding: null });
    expect(wings()).toHaveLength(0);
    expect(c().sliding).toBeUndefined();
    expect(doors(c().boards)).toHaveLength(2);
  });

  it(`${P}: příliš úzká křídla příkaz odmítne`, () => {
    const { f, id } = scene();
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1000 });
    expect(() => f.run('cabinet.setSliding', { cabinetId: id, sliding: { leaves: 6 } })).toThrow(/křídl/);
  });
  it(`${P}: zmenšení skříně s posuvnými dveřmi pod nejužší křídlo příkaz odmítne`, () => {
    const { f, id, wings } = scene({ leaves: 4 });
    expect(() => f.run('cabinet.setCorpus', { cabinetId: id, width: 900 })).toThrow(/křídl/);
    expect(wings().every((b) => b.length >= 300)).toBe(true);
  });
  it(`${P}: víc kolejí než křídel příkaz odmítne (zadní kolej by zůstala prázdná)`, () => {
    const { f, id } = scene();
    expect(() => f.run('cabinet.setSliding', { cabinetId: id, sliding: { tracks: 3 } })).toThrow(/kolej/);
  });
});
