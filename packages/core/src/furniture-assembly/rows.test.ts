// Řady sestavy a společný sokl po jejich obvodu (navrh-nozky, etapa 2, kap. 6): L, U, ostrůvek, volný konec.
import { describe, expect, it } from 'vitest';
import { boardBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { cabinetLegs } from '../cabinet/leg-clear.ts';
import { boardPlanRing } from '../cabinet/draw-shaped.ts';
import { cabinetParts } from '../cabinet/parts.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import {
  BACK,
  LEFT,
  lineOf,
  RIGHT,
  room,
  short,
  STRAIGHT,
  type Line,
  type PlinthKind,
} from './rows-fixture.ts';
import { partRows } from './shared-range.ts';
import type { SharedBinding } from './types.ts';

const P = 'navrh-nozky 6';
const rail = (l: Line) => short(l.cab(l.plinth));
const rowsOfPart = (l: Line) =>
  partRows(l.f.model, l.f.model.furnitureAssemblies![l.aid]!, l.cab(l.plinth).shared as SharedBinding)!;
/** Obrysy dílců soklu v půdorysu, zaokrouhlené. */
const rings = (l: Line): string[] =>
  l.cab(l.plinth).boards.map((b) =>
    boardPlanRing(cabinetFrame(l.f.model, l.cab(l.plinth)), b)
      .map((q: Vec2) => `${Math.round(q.x)},${Math.round(q.y)}`)
      .sort()
      .join(' '),
  );

describe('řady sestavy', () => {
  it(`${P} / 1: řady se poznají z polohy a natočení kusů – rovná, L, U, ostrůvek zády k sobě`, () => {
    const turns = (places: Parameters<typeof lineOf>[1]) =>
      rowsOfPart(lineOf('legs', places)).rows.map((r) => `${r.turn}${r.backed ? 'z' : ''}×${r.cabs.length}`);
    expect(turns(STRAIGHT)).toEqual(['0×2']);
    expect(turns([...STRAIGHT, RIGHT])).toEqual(['0×2', '3×1']);
    // Po cestě zleva doprava při pohledu zepředu: levé rameno, střed, pravé rameno.
    expect(turns([...STRAIGHT, RIGHT, LEFT])).toEqual(['1×1', '0×2', '3×1']);
    expect(turns([...STRAIGHT, ...BACK])).toEqual(['0z×2', '2z×2']);
  });

  it(`${P} / 1: celá linka natočená o 30° má stejné řady i lišty; kus natočený o 45° do společného soklu nepatří`, () => {
    const spin = (deg: number) => (p: readonly [number, number, number, number]) => {
      const a = (deg * Math.PI) / 180;
      const [x, y] = [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
      return [x, y, p[2] + deg, p[3]] as const;
    };
    const l = [...STRAIGHT, RIGHT];
    expect(rail(lineOf('legs', l.map(spin(30))))).toEqual(rail(lineOf('legs', l)));
    const odd = lineOf('recessed', [...STRAIGHT, [2600, 0, 45, 600]]);
    expect(rail(odd)).toEqual(rail(lineOf('recessed', STRAIGHT)));
    expect(odd.cab(odd.ids[2]!).plinthShared).toBeUndefined();
  });
});

describe('sokl po řadách', () => {
  it(`${P} / 2 (S7): L a U na pokos uvnitř jedné sestavy – délka na delší straně, lišty se nepřekrývají`, () => {
    expect(rail(lineOf('recessed', [...STRAIGHT, RIGHT]))).toEqual(['plinth 1274 -i', 'plinth:2 934 -i']);
    expect(rail(lineOf('recessed', [...STRAIGHT, RIGHT, LEFT]))).toEqual([
      'plinth 934 -i',
      'plinth:2 748 ii',
      'plinth:3 934 -i',
    ]);
    // Líc A (y = 50) končí v líci B (x = 1290), zadní strany se potkají o 16 mm dál.
    const [a, b] = rings(lineOf('legs', [...STRAIGHT, RIGHT], { returns: 'none' }));
    expect(a).toBe('0,50 0,66 1290,50 1306,66');
    expect(b).toBe('1290,-900 1290,50 1306,-900 1306,66');
  });

  it(`${P} / 2 (S7): linka do L v jedné sestavě a ze dvou sestav má stejný roh`, () => {
    const one = rings(lineOf('legs', [...STRAIGHT, RIGHT], { returns: 'none' }));
    const two = lineOf('legs', STRAIGHT, { returns: 'none' });
    const other = lineOf('legs', [RIGHT], { returns: 'none' }, two.f);
    expect([...rings(two), ...rings(other)]).toEqual(one);
  });

  it(`${P} / 3 (S8): volný konec – zapuštěný v líci boku, předsazený a na nožkách kolem boku se stejným odsazením`, () => {
    expect(rail(lineOf('recessed', STRAIGHT))).toEqual(['plinth 1800 --']);
    expect(rail(lineOf('flush', STRAIGHT))).toEqual(['plinth 1800 oo', 'plinth-l 560 o-', 'plinth-r 560 o-']);
    const l = lineOf('legs', STRAIGHT);
    expect(rail(l)).toEqual(['plinth 1700 oo', 'plinth-l 510 o-', 'plinth-r 510 o-']);
    expect(rings(l).slice(0, 2)).toEqual(['1734,66 1750,50 50,50 66,66', '50,50 50,560 66,560 66,66']);
  });

  it(`${P} / 3 (S8): konec u stěny nebo u dalšího kusu volný není; po odstranění stěny se sokl zalomí`, () => {
    const l = lineOf('legs', STRAIGHT);
    const wall = l.f.line(vec(1950, -1000), vec(1950, 2000)); // líc stěny 300 přesně v x = 1800
    expect(rail(l)).toEqual(['plinth 1750 o-', 'plinth-l 510 o-']);
    l.f.run('wall.delete', { wallIds: [wall] });
    expect(rail(l)).toHaveLength(3);
    l.f.run('cabinet.create', {
      ...{ storeyId: l.f.storeyId, point: vec(-600, 0), width: 600, height: 2100, depth: 560 },
    });
    expect(rail(l)).toEqual(['plinth 1750 -o', 'plinth-r 510 o-']);
  });

  it(`${P} / 4 (S12): ostrůvek zády k sobě má sokl ze všech čtyř stran, všechny druhy`, () => {
    const sizes: Record<PlinthKind, readonly [number, number]> = {
      recessed: [1800, 1084],
      flush: [1800, 1120],
      legs: [1700, 1020],
    };
    for (const [style, [long, wide]] of Object.entries(sizes))
      expect(rail(lineOf(style as PlinthKind, [...STRAIGHT, ...BACK]))).toEqual([
        `plinth ${long} oo`,
        `plinth-r ${wide} oo`,
        `plinth:2 ${long} oo`,
        `plinth:2-r ${wide} oo`,
      ]);
  });

  it(`${P} / 4 (S12): samostatný ostrůvek = řada v místnosti s průchodem za zády; u stěny zadní sokl není`, () => {
    const l = lineOf('recessed', STRAIGHT);
    room(l.f, -2000, -2000, 4000, 3000);
    expect(rail(l)).toEqual(['plinth 1800 oo', 'plinth-l 542 oo', 'plinth-r 542 oo', 'plinth-b 1800 oo']);
    const wall = lineOf('recessed', STRAIGHT);
    room(wall.f, -2000, -2000, 4000, 710); // zadní stěna v líci zad
    expect(rail(wall)).toEqual(['plinth 1800 --']);
    // Bez stěn kolem se ostrůvek poznat nedá – volba Dokola.
    expect(rail(lineOf('legs', STRAIGHT, { returns: 'around' }))).toHaveLength(4);
  });

  it(`${P} / 4 (S12): nožky u obcházené strany mají kraj 20 mm za lícem lišty, ve vnitřku řady zůstanou`, () => {
    const l = lineOf('legs', [...STRAIGHT, ...BACK]);
    const at = (i: number, line = l) => {
      const c = line.cab(line.ids[i]!);
      const ps = cabinetLegs(line.f.model, c)!.points;
      const xs = ps.map((q) => q.x);
      return [Math.min(...xs), Math.max(...xs), Math.max(...ps.map((q) => q.y))].map(Math.round);
    };
    expect(at(0)).toEqual([90, 850, 510]); // levá skříň: vlevo volný konec 50 + 20 + 20
    expect(at(1)).toEqual([50, 810, 510]);
    const single = lineOf('legs', STRAIGHT, { returns: 'around' });
    expect(at(0, single)).toEqual([90, 850, 470]); // i od zad
    expect(at(0, lineOf('legs', STRAIGHT, { returns: 'none' }))).toEqual([50, 850, 510]);
  });

  it(`${P} / 5: opřené rameno (poloostrov, T) sokl nepřeruší uvnitř a obejde konec`, () => {
    // Rovná řada 1800 a z jejího čela kolmo rameno s čelem doleva, záda doprava volná.
    const l = lineOf('flush', [...STRAIGHT, [700, 0, 270, 900]]);
    const total = l.cab(l.plinth).boards.map((b) => boardBox(b));
    expect(rowsOfPart(l).rows).toHaveLength(2);
    // Roh je na čele ramene; dlouhá řada pokračuje za rameno až ke svému konci.
    expect(rail(l)[0]).toBe('plinth 716 oi');
    expect(total.length).toBeGreaterThanOrEqual(3);
  });

  it(`${P} / 6: poznámka k dílci říká stranu a druh rohu při pohledu na líc`, () => {
    const l = lineOf('legs', [...STRAIGHT, RIGHT]);
    const notes = cabinetParts(l.f.model, l.cab(l.plinth)).map((r) => [Math.round(r.length), r.note]);
    expect(notes).toEqual([
      [1256, 'pokos 45° vlevo (vnější roh) a vpravo (vnitřní roh)'],
      [510, 'pokos 45° vpravo (vnější roh)'],
      [916, 'pokos 45° vlevo (vnitřní roh) a vpravo (vnější roh)'],
      [510, 'pokos 45° vlevo (vnější roh)'],
    ]);
  });
});

describe('ostatní společné díly po řadách', () => {
  const part = (places: Parameters<typeof lineOf>[1], kind: string, extra: object = {}) => {
    const l = lineOf('recessed', places);
    const [id] = l.f.run('assembly.addSharedPart', { assemblyId: l.aid, kind, row: 'lower', ...extra });
    const c = l.cab(id!);
    const f = cabinetFrame(l.f.model, c);
    return c.boards.map((b) => {
      const k = boardBox(b);
      const [p, q] = [toPlan(f, k.x, k.y), toPlan(f, k.x + k.dx, k.y + k.dy)];
      return [p.x, p.y, q.x, q.y].map(Math.round).join(' ');
    });
  };

  it(`${P} / 7: krycí deska do L má v rohu jednu desku, druhá se přiloží; ostrůvek má jednu`, () => {
    expect(part([...STRAIGHT, RIGHT], 'topCover')).toEqual(['0 -20 1800 560', '1220 -900 1800 -20']);
    expect(part([...STRAIGHT, ...BACK], 'topCover')).toEqual(['0 -20 1800 1140']);
    expect(part(STRAIGHT, 'topCover')).toEqual(['0 -20 1800 560']);
  });

  it(`${P} / 7: krycí záda jdou po zádech linky i přes roh; krycí boky na jejích koncích`, () => {
    expect(part([...STRAIGHT, RIGHT], 'backCover')).toEqual(['0 560 1818 578', '1800 -900 1818 578']);
    expect(part([...STRAIGHT, RIGHT], 'sideCover')).toEqual(['1240 -918 1800 -900']);
    expect(part([...STRAIGHT, ...BACK], 'sideCover')).toEqual(['1800 0 1818 1120']);
  });
});

it(`${P} / 1: rovná sestava se nemění – soubor bez řad má stejné dílce v jakémkoli natočení`, () => {
  for (const angle of [0, 90, 180, 270]) {
    const f = fixture();
    const a = (angle * Math.PI) / 180;
    const l = lineOf(
      'recessed',
      [
        [0, 0, angle, 900],
        [900 * Math.cos(a), 900 * Math.sin(a), angle, 900],
      ],
      {},
      f,
    );
    expect(rail(l)).toEqual(['plinth 1800 --']);
  }
});

describe('základ 4: zastaralé výsledky / pořadí kusů', () => {
  it('společný sokl jedné ze dvou řad zůstane po otočení sestavy pod toutéž řadou', () => {
    const f = fixture();
    const cab = (x: number, y: number) =>
      f.run('cabinet.create', {
        storeyId: f.storeyId,
        point: { x, y },
        width: 600,
        height: 870,
        depth: 560,
      })[0]!;
    const back = [0, 600, 1200].map((x) => cab(x, 2590));
    const near = [0, 600, 1200].map((x) => cab(x, 0));
    const [aid] = f.run('assembly.create', { memberIds: [...near, ...back] });
    const [id] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth', from: back[0] });
    const count = () => f.model.cabinets[id!]!.boards.length;
    const was = count();
    for (const angleDeg of [90, 30, 45, 77])
      for (const x of [0, 1234.5]) {
        const rotate = { center: { x, y: 0 }, angleDeg };
        f.run('selection.transform', { cabinetIds: [...near, ...back, id], rotate });
        expect(count()).toBe(was);
      }
    const mirror = { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } };
    f.run('selection.transform', { cabinetIds: [...near, ...back, id], mirror });
    expect(count()).toBe(was);
  });
});
