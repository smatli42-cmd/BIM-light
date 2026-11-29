import { describe, expect, it } from 'vitest';
import { beamEnds } from '../commands/beam/join.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import type { Beam } from './types.ts';

/** Strop 8 × 12 m s horním lícem na ±0,000; příčný řez A (y = 3000, pohled +y, u = x) a podélný B (x = 4000). */
function stolice() {
  const f = beamProject();
  const slabType = Object.values(f.ed.model.slabTypes).find((t) => t.slabFunction === 'structure')?.id;
  const [slab] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: slabType,
    rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 12000 } },
    topOffset: 0,
  });
  const [cross] = f.run('section.create', { start: { x: 0, y: 3000 }, end: { x: 8000, y: 3000 } });
  const [along] = f.run('section.create', { start: { x: 4000, y: 12000 }, end: { x: 4000, y: 0 } });
  const inSec = (sectionId: string, p: Record<string, unknown>) =>
    f.run('beam.inSection', { sectionId, storeyId: f.storeyId, ...p });
  return { ...f, slab: slab as string, cross: cross as string, along: along as string, inSec };
}

const topOf = (f: ReturnType<typeof stolice>, id: string) => beamEnds(f.ed.model, f.get(id))[1]?.point.z;

/** Vaznice průřezem (horní líc 2600), sloupek tažený od stropu ke spodnímu líci vaznice. */
function purlinAndPost(f: ReturnType<typeof stolice>) {
  const [purlin] = f.inSec(f.cross, { a: { u: 4000, z: 2600 }, role: 'purlin', vAlign: 'top', length: 4200 });
  const [post] = f.inSec(f.cross, { a: { u: 4000, z: 0 }, b: { u: 4000, z: 2400 }, role: 'post' });
  return { purlin: purlin as string, post: post as string };
}

describe('K3 / ruční kreslení krovu: automatické spoje', () => {
  it('K3 / vaznice průřezem v řezu: kolmo k rovině řezu, na střed roviny, zadaná délka', () => {
    const f = stolice();
    const { purlin } = purlinAndPost(f);
    const b = f.get(purlin);
    expect([b.start.x, b.start.y, b.end.y, b.start.z]).toEqual([4000, 900, 5100, 2600]);
  });

  it('K3 / sloupek tažením v řezu: leží v rovině řezu a je připojený k vaznici i stropu', () => {
    const f = stolice();
    const { purlin, post } = purlinAndPost(f);
    const b = f.get(post);
    expect([b.start.y, b.end.y]).toEqual([3000, 3000]);
    expect(b.startCut).toEqual({ kind: 'element', elementId: f.slab });
    expect(b.endCut).toEqual({ kind: 'element', elementId: purlin });
  });

  it('K3 / sloupek k vaznici: změna výšky vaznice změní délku sloupku; Undo ji vrátí', () => {
    const f = stolice();
    const { purlin, post } = purlinAndPost(f);
    f.run('beam.move', { beamIds: [purlin], vector: { x: 0, y: 0, z: 300 } });
    expect(topOf(f, post)).toBe(2700);
    f.ed.undo();
    expect(topOf(f, post)).toBe(2400);
  });

  it('K3 / pásek tažením v řezu: od líce sloupku ke spodnímu líci vaznice, posun vaznice ho protáhne', () => {
    const f = stolice();
    const { purlin, post } = purlinAndPost(f);
    // Podélný řez B: u = 12000 − y; sloupek v y = 3000 → u = 9000, líc sloupku u = 9070.
    const [brace] = f.inSec(f.along, { a: { u: 9070, z: 1600 }, b: { u: 9870, z: 2400 }, role: 'brace' });
    const b = f.get(brace as string);
    expect(b.startCut).toEqual({ kind: 'element', elementId: post });
    expect(b.endCut).toEqual({ kind: 'element', elementId: purlin });
    f.run('beam.move', { beamIds: [purlin], vector: { x: 0, y: 0, z: 300 } });
    expect(topOf(f, brace as string)).toBe(2700);
  });

  it('K3 / pásek ze sloupku a vaznice: 45° v rovině vaznice, posun vaznice protáhne sloupek i pásek', () => {
    const f = stolice();
    const { purlin, post } = purlinAndPost(f);
    const [brace] = f.run('beam.brace', { postId: post, purlinId: purlin, side: 1 });
    const ends = beamEnds(f.ed.model, f.get(brace as string));
    const [s, e] = [ends[0]?.point, ends[1]?.point];
    expect(s && e && Math.abs(Math.abs(e.z - s.z) - Math.hypot(e.x - s.x, e.y - s.y))).toBeLessThan(1);
    f.run('beam.move', { beamIds: [purlin], vector: { x: 0, y: 0, z: 300 } });
    expect([topOf(f, post), topOf(f, brace as string)]).toEqual([2700, 2700]);
  });

  it('K3 / bez prvku pod koncem: konec zůstane volný (kolmo k ose)', () => {
    const f = stolice();
    const [free] = f.inSec(f.cross, { a: { u: 1000, z: 500 }, b: { u: 2000, z: 1500 }, role: 'brace' });
    expect(f.get(free as string).startCut).toBeUndefined();
    expect(f.get(free as string).endCut).toBeUndefined();
  });

  it('K3 / beam.create s autoJoin (půdorys): sloupek se zadanou výškou bez prvku nahoře má volný vršek', () => {
    const f = stolice();
    const [post] = f.run('beam.post', { storeyId: f.storeyId, point: { x: 2000, y: 2000 }, height: 2300 });
    const b = f.get(post as string);
    expect([b.end.z, b.startCut?.kind, b.endCut]).toEqual([2300, 'element', undefined]);
    const id = f.beam({
      role: 'post',
      start: { x: 5000, y: 5000, z: 0 },
      end: { x: 5000, y: 5000, z: 2000 },
      autoJoin: true,
    });
    expect(f.get(id).startCut).toEqual({ kind: 'element', elementId: f.slab });
  });
});

describe('K3 / kleštiny a výměna', () => {
  /** Dvě protilehlé krokve 45° v příčném řezu (y = 3000) a krokev vedle (y = 4000). */
  function rafters(f: ReturnType<typeof stolice>) {
    const r = (y: number, x0: number, x1: number) =>
      f.beam({ role: 'rafter', start: { x: x0, y, z: 0 }, end: { x: x1, y, z: 4000 } });
    return { left: r(3000, 0, 4000), right: r(3000, 8000, 4000), next: r(4000, 0, 4000) };
  }

  it('K3 / kleštiny tažením v řezu mezi krokvemi: párová dvojice po stranách krokví', () => {
    const f = stolice();
    const { left, right } = rafters(f);
    const made = f.inSec(f.cross, { a: { u: 2500, z: 2500 }, b: { u: 5500, z: 2500 }, role: 'collar' });
    expect(made).toHaveLength(2);
    const [a, b] = made.map((id) => f.get(id)) as [Beam, Beam];
    expect([a.role, a.start.z, Math.abs(a.start.y - b.start.y)]).toEqual(['collar', 2500, 140]);
    expect(a.startCut).toEqual({ kind: 'element', elementId: left, side: 'far' });
    expect(a.endCut).toEqual({ kind: 'element', elementId: right, side: 'far' });
  });

  it('K3 / výměna mezi krokvemi: kolmo na krokev, konce k lícům krokví; posun krokve ji protáhne', () => {
    const f = stolice();
    const { left, next } = rafters(f);
    const [t] = f.run('beam.trimmer', { rafterIds: [left, next], at: { x: 2000, y: 3300 } });
    const b = f.get(t as string);
    expect([b.role, b.ifcClass, b.start.x, b.start.z, b.end.y]).toEqual([
      'trimmer',
      'IfcMember',
      2000,
      2000,
      4000,
    ]);
    const len = () => {
      const e = beamEnds(f.ed.model, f.get(t as string));
      return Math.round(Math.abs((e[1]?.point.y ?? 0) - (e[0]?.point.y ?? 0)));
    };
    expect(len()).toBe(920);
    f.run('beam.move', { beamIds: [next], vector: { x: 0, y: 200 } });
    expect(len()).toBe(1120);
    f.ed.undo();
    expect(len()).toBe(920);
  });
});

describe('K3 / kopie vazby jako skupiny 6× po 4200', () => {
  function vazba() {
    const f = stolice();
    const { purlin, post } = purlinAndPost(f);
    const braces = [1, -1].map(
      (side) => f.run('beam.brace', { postId: post, purlinId: purlin, side })[0] as string,
    );
    const [groupId] = f.run('group.create', { memberIds: [purlin, post, ...braces], name: 'Plná vazba V1' });
    return { ...f, purlin, post, braces, groupId: groupId as string };
  }
  const roles = (f: ReturnType<typeof vazba>, role: string) =>
    Object.values(f.ed.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);

  it('K3 / propojená kopie: vnitřní spoje vedou na kopie, změna výšky vaznice v jedné instanci změní všechny', () => {
    const f = vazba();
    f.run('group.copy', { groupId: f.groupId, vector: { x: 0, y: 4200 }, count: 6, linked: true });
    const posts = roles(f, 'post');
    expect(posts).toHaveLength(7);
    for (const p of posts) {
      const target = f.ed.model.elements[(p.endCut as { elementId: string }).elementId] as Beam;
      expect([target.role, Math.round(target.start.y + 2100)]).toEqual(['purlin', Math.round(p.start.y)]);
    }
    f.run('beam.move', { beamIds: [f.purlin], vector: { x: 0, y: 0, z: 300 } });
    expect(roles(f, 'post').map((p) => topOf(f, p.id))).toEqual(Array(7).fill(2700));
    expect(roles(f, 'brace').map((p) => topOf(f, p.id))).toEqual(Array(14).fill(2700));
  });

  it('K3 / samostatná kopie: spoje vedou na vlastní vaznici, posun jedné vaznice protáhne jen svou vazbu', () => {
    const f = vazba();
    f.run('group.copy', { groupId: f.groupId, vector: { x: 0, y: 4200 }, count: 6, linked: false });
    const purlins = roles(f, 'purlin').sort((a, b) => a.start.y - b.start.y);
    const last = purlins[6] as Beam;
    f.run('beam.move', { beamIds: [last.id], vector: { x: 0, y: 0, z: 300 } });
    const tops = roles(f, 'post').map((p) => topOf(f, p.id));
    expect(tops.filter((z) => z === 2700)).toHaveLength(1);
    expect(tops.filter((z) => z === 2400)).toHaveLength(6);
  });
});
