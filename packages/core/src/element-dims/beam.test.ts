// Dočasné kóty trámu a sloupku (pokyn uživatele 2026-12-22 „i k ostatním prvkům“; akceptační list docs/STAV-interier.md,
// Dočasné kóty trámu, sloupku a schodiště; základy 16, 20, 25).
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { vec } from '../geometry/index.ts';
import type { PieceSide } from '../temp-dims/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { elementGaps, elementMoveEffects } from './index.ts';

const T = 'STAV-interier / dočasné kóty trámu';

function scene() {
  const f = fixture();
  const walls = room(f, 8000, 6000);
  const beam = (p: Record<string, unknown>) => f.run('beam.create', { storeyId: f.storeyId, ...p })[0]!;
  const rafter = (x: number, extra = {}) =>
    beam({
      role: 'rafter',
      start: { x, y: 0, z: 900 },
      end: { x, y: 3000, z: 3900 },
      vAlign: 'bottom',
      ...extra,
    });
  const purlin = (y: number, z = 2900) =>
    beam({ role: 'purlin', start: { x: 500, y, z }, end: { x: 7500, y, z }, vAlign: 'top' });
  const post = (x: number, y: number, topId?: string) =>
    f.run('beam.post', {
      storeyId: f.storeyId,
      point: vec(x, y),
      ...(topId ? { topId } : { height: 2400 }),
    })[0]!;
  const gaps = (id: string) => elementGaps(f.model, id);
  const gap = (id: string, side: PieceSide) => gaps(id).find((g) => g.side === side);
  const get = (id: string) => f.model.elements[id] as Beam;
  const set = (elementId: string, side: PieceSide, value: number) =>
    f.editor.execute('element.setDistance', { elementId, side, value });
  return { f, walls, beam, rafter, purlin, post, gaps, gap, get, set };
}

describe(`${T} 1: krokev a vaznice`, () => {
  it('krokev měří osově k sousedním krokvím, krajní k líci stěny; přepis ji posune kolmo, výška zůstane', () => {
    const { walls, rafter, gap, gaps, get, set } = scene();
    const [a, b, c] = [rafter(1000), rafter(2000), rafter(3200)];
    expect(gaps(b).map((g) => g.side)).toEqual(['left', 'right']);
    expect(gap(b, 'left')).toMatchObject({ other: { kind: 'beam', id: a } });
    expect(gap(b, 'left')!.value).toBeCloseTo(1000, 3);
    expect(gap(b, 'right')!.value).toBeCloseTo(1200, 3);
    expect(gap(a, 'left')).toMatchObject({ other: { kind: 'wall', id: walls[0] } });
    expect(gap(a, 'left')!.value).toBeCloseTo(1000, 3);
    expect(set(b, 'left', 900).ok).toBe(true);
    expect(get(b).start).toMatchObject({ x: 1900, y: 0, z: 900 });
    expect(get(b).end).toMatchObject({ x: 1900, y: 3000, z: 3900 });
    expect(get(a).start.x).toBe(1000);
    expect(get(c).start.x).toBe(3200);
  });

  it('osa zarovnaná k boku průřezu: měří se od středu trámu, ne od uložené osy', () => {
    const { rafter, gap, f } = scene();
    const [a, b] = [rafter(1000), rafter(2000, { hAlign: 'left' })];
    const w = f.model.beamTypes[(f.model.elements[b] as Beam).typeId]!.width;
    expect(Math.abs(gap(a, 'right')!.value - 1000)).toBeCloseTo(w / 2, 3);
  });

  it('přiložená kleština, pásek v ose vaznice ani trám jiného směru nejsou soused', () => {
    const { f, rafter, purlin, post, gap } = scene();
    const [a, b] = [rafter(2000), rafter(3000)];
    const a2 = f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'rafter',
      start: { x: 2000, y: 6000, z: 900 },
      end: { x: 2000, y: 3000, z: 3900 },
      vAlign: 'bottom',
    })[0]!;
    f.run('beam.collarPair', { rafterIds: [a, a2], z: 2600 });
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'beam', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(1000, 3);
    const [p, q] = [purlin(1500), purlin(4500)];
    const s = post(4000, 1500);
    f.run('beam.brace', { postId: s, purlinId: p, side: 1, angle: 45, footHeight: 1400 });
    expect(gap(p, 'left')).toMatchObject({ other: { kind: 'beam', id: q } });
    expect(gap(p, 'left')!.value).toBeCloseTo(3000, 3);
  });

  it('konec příčky kolmé k trámu se neměří, trám se nezastaví ani o zeď, na které leží', () => {
    const { f, walls, purlin, gap } = scene();
    f.line(vec(4000, 0), vec(4000, 1000));
    const p = purlin(2500);
    expect(gap(p, 'right')).toMatchObject({ other: { kind: 'wall', id: walls[3] } });
    expect(gap(p, 'right')!.value).toBeCloseTo(2500, 3);
    const [plate] = f.run('beam.onWall', { wallIds: [walls[1]], align: 'center' });
    const inner = ['left', 'right'].map((s) => gap(plate!, s as PieceSide)).filter((g) => g);
    expect(inner).toHaveLength(1);
    expect(inner[0]!.other).toEqual({ kind: 'beam', id: p });
  });
});

describe(`${T} 2: sloupek`, () => {
  it('měří ve dvou směrech: osově ke sloupku, jinak k líci stěny; posune se jen v tom směru', () => {
    const { post, gap, get, set } = scene();
    const [a, b] = [post(2000, 1500), post(5000, 1500)];
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'beam', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(3000, 3);
    expect(gap(a, 'left')!.value).toBeCloseTo(2000, 3);
    expect(gap(a, 'front')!.value).toBeCloseTo(1500, 3);
    expect(gap(a, 'back')!.value).toBeCloseTo(4500, 3);
    expect(set(a, 'front', 1200).ok).toBe(true);
    expect(get(a).start).toMatchObject({ x: 2000, y: 1200 });
    expect(get(b).start).toMatchObject({ x: 5000, y: 1500 });
  });

  it('sloupek osou na líci příčky neměří skrz ni do další místnosti', () => {
    const { f, post, gap } = scene();
    const wall = f.line(vec(4000, 0), vec(4000, 6000));
    const other = post(1500, 3000);
    const face = gap(other, 'right')!;
    expect(face.other).toEqual({ kind: 'wall', id: wall });
    const a = post(face.to.x, 1500);
    expect(gap(a, 'right')).toBeUndefined();
    expect(gap(a, 'left')!.value).toBeCloseTo(face.to.x, 3);
  });

  it('natočený sloupek měří ve svých osách, vlevo a vpravo zůstává podle výkresu', () => {
    const { f, post, gap, get } = scene();
    const a = post(2000, 2000);
    f.run('beam.update', { beamIds: [a], rotation: 90 });
    expect(gap(a, 'left')!.value).toBeCloseTo(2000, 3);
    f.run('beam.update', { beamIds: [a], rotation: 30 });
    const g = gap(a, 'left')!;
    expect(g.dir.x).toBeLessThan(-0.8);
    expect(f.editor.execute('element.setDistance', { elementId: a, side: 'left', value: 1000 }).ok).toBe(
      true,
    );
    expect(gap(a, 'left')!.value).toBeCloseTo(1000, 3);
    expect(get(a).start.y).not.toBeCloseTo(2000, 0);
  });
});

describe(`${T} 3: šikmý trám`, () => {
  it('v půdorysu šikmý trám měří k rovnoběžnému kolmo, bez něj k nejbližšímu místu stěny', () => {
    const { beam, gap, set } = scene();
    const skew = (dx: number) =>
      beam({ start: { x: 1000 + dx, y: 1000, z: 2500 }, end: { x: 3000 + dx, y: 3000, z: 2500 } });
    const [a, b] = [skew(0), skew(2000)];
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'beam', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(2000 / Math.SQRT2, 3);
    expect(gap(a, 'left')?.other.kind).toBe('wall');
    expect(set(a, 'right', 1000).ok).toBe(true);
    expect(gap(a, 'right')!.value).toBeCloseTo(1000, 3);
  });
});

describe(`${T} 4: vazby a krov`, () => {
  it('vaznice na zdi nebo se sloupky řekne, co se posunem změní; 0 se odmítne', () => {
    const { f, walls, purlin, post, get, set } = scene();
    const p = purlin(2500);
    const s = post(4000, 2500, p);
    f.run('beam.brace', { postId: s, purlinId: p, side: 1, angle: 45, footHeight: 1400 });
    expect(elementMoveEffects(f.model, p).join()).toMatch(/přizpůsobí: .*pásek/);
    const r = set(p, 'right', 2000);
    expect(r.ok && r.notes?.join()).toMatch(/pásek/);
    const [plate] = f.run('beam.onWall', { wallIds: [walls[1]], align: 'center' });
    expect(elementMoveEffects(f.model, plate!).join()).toContain('vazba trámu na zeď');
    expect(set(p, 'right', 0)).toMatchObject({ ok: false });
    expect(get(plate!).place).toBeDefined();
  });

  it('trám z generátoru se posunem zamkne a přepočet krovu ho nevrátí', () => {
    const { f, get, gaps, set } = scene();
    const outline = [vec(0, 0), vec(8000, 0), vec(8000, 6000), vec(0, 6000)];
    const typeId = Object.keys(f.model.roofTypes)[0];
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId,
      outline,
      shape: 'gable',
      slope: 40,
    });
    f.run('roofFrame.create', { roofId });
    const rafters = Object.values(f.model.elements).filter(
      (e): e is Beam => e.category === 'beam' && e.role === 'rafter',
    );
    const b = rafters.find((x) => gaps(x.id).filter((g) => g.other.kind === 'beam').length === 2)!;
    const g = gaps(b.id)[0]!;
    const r = set(b.id, g.side, g.value - 100);
    expect(r.ok && r.notes?.join()).toContain('zamyká');
    expect(get(b.id).generator?.locked).toBe(true);
    const moved = get(b.id).start;
    f.run('roof.update', { roofIds: [roofId], slope: 42 });
    expect(get(b.id).start).toEqual(moved);
  });

  it('zamčená trvalá kóta posun odmítne, neznámý prvek a strana bez souseda taky', () => {
    const { f, rafter, set, get } = scene();
    const [a, b] = [rafter(1000), rafter(2000)];
    const [dim] = f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: a, edge: 4 },
        { outline: 'beam', ownerId: b, edge: 4 },
      ],
      offset: -800,
    });
    f.run('dimension.setLocked', { dimensionId: dim, locked: true });
    expect(set(b, 'left', 800)).toMatchObject({ ok: false, error: { code: 'lock-violation' } });
    expect(get(b).start.x).toBe(2000);
    expect(set(b, 'front', 800).ok).toBe(false);
    expect(set('neni', 'left', 800).ok).toBe(false);
  });

  it('trám na jiném podlaží není soused', () => {
    const { f, rafter, gap } = scene();
    const a = rafter(1000);
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upper = Object.keys(f.model.storeys).find((id) => id !== f.storeyId)!;
    f.run('beam.create', {
      storeyId: upper,
      start: { x: 1500, y: 0, z: 0 },
      end: { x: 1500, y: 3000, z: 0 },
    });
    expect(gap(a, 'right')?.other.kind).toBe('wall');
  });
});
