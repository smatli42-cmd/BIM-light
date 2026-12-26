// Skutečné tvary dutých profilů a vlysů (pokyn uživatele 2026-12-26; docs/STAV-nabytek-atyp.md „Skutečné tvary
// profilů a kování“, akceptační list 1, 2 a 6). Kování: real-shapes-hardware.test.ts.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Detail } from '../style/types.ts';
import { fixture } from '../testing/fixture.ts';
import { area, bounds, cutAt, look, plan, ringArea, volume } from '../testing/furniture-shapes.ts';
import { flatPlane } from '../wall-roof/underside.ts';
import { boardBox, cabinetFrame } from './frame.ts';
import { frontStyleOf } from './front-style.ts';
import { styledSolids } from './front-style-solids.ts';
import { cabinetTriangles } from './solid-mesh.ts';
import { cabinetSolidPlans } from './part-clash.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / skutečné tvary';

function table(p: object) {
  const f = fixture();
  const profileId = (q: object) => f.run('profile.create', q)[0] as string;
  const size = { width: 1200, depth: 700, height: 750 };
  const make = (q: object) =>
    f.run('cabinet.createTable', { storeyId: f.storeyId, point: vec(0, 0), ...size, ...q })[0] as string;
  const id = make('form' in p ? { base: 'legs', profileId: profileId(p) } : p);
  const c = () => f.model.cabinets[id] as Cabinet;
  const legs = () => cabinetSolids(f.model, c()).filter((x) => x.boardId.startsWith('prof:'));
  return { f, id, c, legs };
}

describe(`${P} 1: duté profily`, () => {
  it(`${P} 1: jekl 40 × 40 × 2 má v řezu lubem i v tělesech stěnu 2 mm a dutinu`, () => {
    const { f, id, c, legs } = table({ base: 'frame', template: 'rhs-40x40' });
    const cut = cutAt(f, id, 600).flatMap((x) => x.shapes);
    const hollow = cut.filter((s) => s.holes.length === 1);
    expect(hollow).toHaveLength(2);
    for (const s of hollow) expect(area(s)).toBeCloseTo(40 * 40 - 36 * 36, 0);
    // Noha: objem stěny po celé výšce pod deskou, ne plný hranol.
    const leg = c().profileParts!.find((p) => p.gen === 'table:leg:fl')!;
    const own = legs().filter((x) => x.boardId.startsWith(`prof:${leg.id}:`));
    expect(volume(own)).toBeCloseTo((40 * 40 - 36 * 36) * 725, -1);
  });

  it(`${P} 1: trubka je mezikruží, L a U mají v řezu svůj průřez`, () => {
    const round = table({ shape: 'round', base: 'pedestal', width: 900, template: 'tube-80x3' });
    const ring = Math.PI * (40 ** 2 - 37 ** 2);
    const z = bounds(round.legs()).z as [number, number];
    expect(Math.abs(volume(round.legs()) / (z[1] - z[0]) / ring - 1)).toBeLessThan(0.02);
    const l = table({ form: 'l', dims: { b: 50, h: 50, t: 5 } });
    expect(volume(l.legs())).toBeCloseTo(4 * (50 * 5 + 45 * 5) * 725, -1);
    const u = table({ form: 'u', dims: { b: 40, h: 80, tw: 5, tf: 6 } });
    expect(volume(u.legs())).toBeCloseTo(4 * (40 * 6 * 2 + 68 * 5) * 725, -1);
  });

  it(`${P} 1: lamely z jeklu jsou duté a náraz dál počítá s plným obalem`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 700, depth: 400 },
    });
    const c = () => f.model.cabinets[id as string] as Cabinet;
    const side = c().boards.find((b) => b.orientation === 'side' && b.x === 0)!.id;
    const [profileId] = f.run('profile.create', { form: 'rhs', dims: { b: 30, h: 20, t: 2 } });
    const host = { kind: 'board', id: side, face: 'front' };
    f.run('cabinet.addSlats', { cabinetId: id, host, profileId, layout: { kind: 'pitch', value: 60 } });
    const slat = cabinetSolids(f.model, c()).filter((x) => /^slat:l1:1$|^slat:l1:1#/.test(x.key));
    const h = bounds(slat).z as [number, number];
    expect(volume(slat) / (h[1] - h[0])).toBeCloseTo(30 * 20 - 26 * 16, 0);
    const plans = slat.flatMap(cabinetSolidPlans);
    expect(plans).toHaveLength(1);
  });

  it(`${P} 1: trubka po oblouku má rozumný počet těles a 3D bez vnitřních stěn`, () => {
    const f = fixture();
    const size = { width: 2000, height: 700, depth: 800 };
    const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size });
    const [profileId] = f.run('profile.create', { template: 'tube-80x3' });
    const path = [0, 2000].map((x) => ({ x, y: 0, z: 800 }));
    f.run('cabinet.addProfilePart', { cabinetId: id, profileId, role: 'panel', path, arcs: [1] });
    const c = f.model.cabinets[id as string] as Cabinet;
    const own = cabinetSolids(f.model, c).filter((x) => x.boardId.startsWith('prof:'));
    const chords = own.filter((x) => x.bulk).length;
    expect(chords).toBeGreaterThan(30);
    expect(own).toHaveLength(20 * chords);
    // Plášť a dutina každé tětivy (4 trojúhelníky na dílek) a dvě čela; dílky se uvnitř stěny nedotýkají.
    expect(cabinetTriangles(own)).toHaveLength(20 * chords * 4 + 2 * 20 * 2);
  });

  it(`${P} 1: nohy stolu – náraz s obalem, délka výpisu beze změny; plný profil bez náhradního tělesa`, () => {
    const { legs } = table({ base: 'legs', template: 'rhs-40x40' });
    expect(legs().length).toBeGreaterThan(4);
    expect(legs().flatMap(cabinetSolidPlans)).toHaveLength(4);
    const solid = table({ form: 'rect', dims: { b: 40, h: 40 } });
    expect(solid.legs()).toHaveLength(4);
    expect(solid.legs().every((x) => x.bulk === undefined)).toBe(true);
  });

  it(`${P} 1, 4: půdorys – noha L svým tvarem, dutina jeklu jen v jemné podrobnosti`, () => {
    const l = table({ form: 'l', dims: { b: 50, h: 50, t: 5 } });
    const role = plan(l.f, l.id, 'fine').filter((p) => p.points.length === 6);
    expect(role).toHaveLength(4);
    expect(ringArea(role[0]!.points)).toBeCloseTo(50 * 5 + 45 * 5, 0);
    const j = table({ base: 'legs', template: 'rhs-40x40' });
    const inner = (d: Detail) => plan(j.f, j.id, d).filter((p) => Math.abs(ringArea(p.points) - 36 * 36) < 1);
    expect(inner('fine')).toHaveLength(4);
    expect(inner('coarse')).toEqual([]);
  });
});

/** Vlys 60 × 18 se zkosením 7 × 4 a osazením na líci, drážka 8 × 6. */
const VLYS = [[0, 0], [60, 0], [60, 6], [52, 6], [52, 12], [60, 12], [60, 14], [55, 14], [48, 18], [0, 18]].map(([x, y]) => vec(x!, y!)); // prettier-ignore

function door(joint: 'miter' | 'butt', points: readonly Vec2[] | null = VLYS, infill = 'panel') {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 1000, depth: 400 },
  });
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'left' });
  const profile = points ? { profileId: f.run('profile.create', { contour: { points } })[0] } : {};
  const [styleId] = f.run('frontStyle.create', {
    ...{ name: 'Rám', kind: 'frame', stile: 60, rail: 60, joint, infill, thickness: 6, ...profile },
  });
  f.run('cabinet.setFrontStyle', { cabinetId: id, path: [], styleId });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const d = c().boards.find((b) => b.role === 'door')!;
  const own = cabinetSolids(f.model, c()).filter((x) => x.boardId === d.id);
  /** Kusy jednoho vlysu nebo výplně (0 levý, 1 pravý, 2 spodní, 3 horní, 4 výplň). */
  const bar = (i: number) => own.filter((x) => x.whole === `board:${d.id}/${i}`);
  return { f, id: id as string, c, box: boardBox(d), own, bar };
}

describe(`${P} 2: rám čela podle profilu vlysu`, () => {
  const AREA = ringArea(VLYS);

  it.each(['miter', 'butt'] as const)(
    `${P} 2: řez dvířky (%s) má průřez vlysu se zkosením a drážkou`,
    (joint) => {
      const { f, id, box } = door(joint);
      const shapes = cutAt(f, id, box.x + box.dx / 2)
        .filter((x) => x.materialId !== null || x.shapes.length)
        .flatMap((x) => x.shapes)
        .filter((s) => Math.max(...s.outer.map((p) => p.x)) <= Math.min(...s.outer.map((p) => p.x)) + 18.01);
      const rails = shapes.filter((s) => Math.abs(area(s) - AREA) < 1);
      expect(rails).toHaveLength(2);
      // Výplň 6 mm sahá do drážek 8 mm nahoře i dole.
      const infill = shapes.find((s) => Math.abs(area(s) - 6 * (box.dz - 120 + 16)) < 1);
      expect(infill).toBeDefined();
    },
  );

  it(`${P} 2: pokos – objem vlysů odpovídá tažení profilu po obvodu, nic se nepřekrývá`, () => {
    const { bar, box } = door('miter');
    // Pokos zkracuje vlys o dvojnásobek vzdálenosti těžiště od vnější hrany (Pappos).
    const cx = VLYS.reduce((s, p, i) => {
      const q = VLYS[(i + 1) % VLYS.length]!;
      return s + (p.x + q.x) * (p.x * q.y - q.x * p.y);
    }, 0) / (6 * AREA); // prettier-ignore
    expect(volume(bar(0))).toBeCloseTo(AREA * (box.dz - 2 * cx), -2);
    expect(volume(bar(3))).toBeCloseTo(AREA * (box.dx - 2 * cx), -2);
  });

  it(`${P} 2: tupý spoj – vodorovný vlys dosedá do tvaru svislého, rohy jsou plné bez průniku`, () => {
    const { bar, box } = door('butt');
    const reach = VLYS.length && 60;
    const gap = reach * 18 - AREA; // plocha, o kterou je svislý vlys užší než obdélník
    const between = box.dx - 120;
    // Vodorovný vlys = průřez × světlost + výplň tvaru svislého vlysu na obou koncích.
    expect(volume(bar(2))).toBeGreaterThan(AREA * between);
    expect(volume(bar(2))).toBeLessThan(AREA * between + 2 * gap * 60);
    const x = bounds(bar(2)).x as [number, number];
    expect(x[0]).toBeGreaterThanOrEqual(box.x + 48 - 0.01);
    expect(x[0]).toBeLessThan(box.x + 60);
  });

  it(`${P} 2: v čele je vidět hrana profilu; zezadu hladký vlys, v hrubé podrobnosti nic navíc`, () => {
    const { f, id } = door('miter');
    const edges = (d: Detail) =>
      look(f, id, d).filter((p) => p.source.role.includes('hrana tvaru') && p.points.length === 2);
    // Dvě hrany (zkosení, osazení) na čtyřech vlysech.
    expect(edges('fine').length).toBeGreaterThanOrEqual(8);
    expect(edges('coarse')).toEqual([]);
  });

  it(`${P} 2: bez profilu nebo s profilem, který na vlys nejde, zůstává obdélník`, () => {
    const plain = door('miter', null);
    expect(plain.own).toHaveLength(5);
    expect(plain.own.every((x) => x.bulk === undefined && !x.creases)).toBe(true);
    // Drážka 30 mm z obou stran se do vlysu 18 mm nevejde.
    const deep = [[0, 0], [60, 0], [60, 40], [30, 40], [30, 60], [60, 60], [60, 100], [0, 100]].map(([x, y]) => vec(x!, y!)); // prettier-ignore
    const wrong = door('miter', deep);
    expect(wrong.own).toHaveLength(5);
    expect(volume(wrong.own)).toBeCloseTo(volume(plain.own), 0);
  });

  it(`${P} 2: čelo s výřezem v hrubé podrobnosti vypadá jako bez profilu (výplň bez švů)`, () => {
    const drawn = (points: readonly Vec2[] | null) => {
      const { f, id, box, c } = door('miter', points);
      const boardId = c().boards.find((b) => b.role === 'door')!.id;
      const hole = { shape: 'circle', x: box.dx / 2, y: box.dz / 2, width: 100 };
      f.run('cutout.add', { cabinetId: id, boardId, ...hole });
      const round = (v: number) => Math.round(v * 10);
      return look(f, id, 'coarse')
        .map((p) =>
          p.points
            .map((q) => `${round(q.x)},${round(q.y)}`)
            .sort()
            .join(' '),
        ) // prettier-ignore
        .sort();
    };
    expect(drawn(null).length).toBeGreaterThan(40);
    expect(drawn(VLYS)).toEqual(drawn(null));
  });

  it(`${P} 2: vlys s profilem pod šikminou se seřízne, hranu tvaru nekreslí`, () => {
    const { f, c, box, own } = door('miter');
    const board = c().boards.find((b) => b.role === 'door')!;
    const big = [vec(-9e3, -9e3), vec(9e3, -9e3), vec(9e3, 9e3), vec(-9e3, 9e3)];
    const z = box.z + box.dz / 2;
    const roof = [{ ...flatPlane(z), roofId: 'r', polygon: big }];
    const style = frontStyleOf(f.model, c(), board)!;
    const cut = styledSolids(f.model, cabinetFrame(f.model, c()), c(), board, style, roof);
    expect(bounds(cut).z[1]).toBeCloseTo(z, 3);
    expect(volume(cut) / volume(own)).toBeCloseTo(0.5, 2);
    expect(cut.filter((x) => x.clipped).every((x) => !x.creases)).toBe(true);
  });

  it(`${P} 2: sklo a lamely výplně zůstávají samostatné kusy se svým materiálem`, () => {
    const g = door('butt', VLYS, 'glass');
    const glass = g.own.filter((x) => !x.whole);
    expect(glass).toHaveLength(1);
    expect(g.f.model.materials[glass[0]!.materialId as string]?.name).toMatch(/sklo/i);
    const s = door('miter', VLYS, 'slats');
    expect(s.own.filter((x) => !x.whole).length).toBeGreaterThan(3);
  });
});
