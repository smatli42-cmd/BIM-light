// Dočasné kóty vpusti a elektro prvku (akceptační list docs/STAV-interier.md, Dočasné kóty dalších prvků 1–3; základ 25).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { parapetRoof } from '../parapet/recipe.ts';
import { drainageReport, drainsAt } from '../flat-roof/index.ts';
import type { Slab } from '../slab/types.ts';
import type { PieceSide } from '../temp-dims/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { elementGaps } from './index.ts';

const T = 'STAV-interier / dočasné kóty dalších prvků';

function tools(f: ReturnType<typeof fixture>) {
  return {
    gap: (id: string, side: PieceSide) => elementGaps(f.model, id).find((g) => g.side === side),
    sides: (id: string) => elementGaps(f.model, id).map((g) => g.side),
    set: (elementId: string, side: PieceSide, value: number) =>
      f.editor.execute('element.setDistance', { elementId, side, value }),
  };
}

function roofScene() {
  const f = fixture();
  const r = parapetRoof(f);
  const [a, b] = Object.keys(f.model.drains) as [string, string];
  return { f, r, a, b, at: (id: string) => f.model.drains[id]!.point, ...tools(f) };
}

describe(`${T} 1: vpusť`, () => {
  it('měří osově ve dvou směrech k atice a k další vpusti; přepis ji posune jen v tom směru', () => {
    const { f, r, a, b, at, gap, set } = roofScene();
    const slab = () => f.model.elements[f.model.drains[a]!.hostId] as Slab;
    const { volume } = drainageReport(f.model, slab());
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'drain', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(6000, 3);
    expect(gap(a, 'left')!.value).toBeCloseTo(3000, 3);
    expect(r.wallIds).toContain(gap(a, 'left')!.other.id);
    expect([gap(a, 'front')!.value, gap(a, 'back')!.value]).toEqual([4000, 4000]);
    expect(set(a, 'left', 2500).ok).toBe(true);
    expect(at(a)).toEqual({ x: 2500, y: 4000 });
    expect(at(b)).toEqual({ x: 9000, y: 4000 });
    // Spád se přepočte: vpusti jsou dál od sebe, klínů je víc.
    expect(drainageReport(f.model, slab()).volume).toBeGreaterThan(volume);
    expect(set(a, 'left', 0).ok).toBe(false);
  });

  it('střecha bez atiky měří k hraně desky, otvor je bližší; stěny pod střechou se neměří', () => {
    const f = fixture();
    const typeId = Object.keys(f.model.slabTypes)[0];
    const [slabId] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId,
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
      topOffset: 3300,
      slabFunction: 'roof',
    });
    room(f, 5000, 4000);
    const [d] = f.run('drain.place', { slabId, points: [vec(3000, 2000)] }) as [string];
    const { gap } = tools(f);
    expect(gap(d, 'left')).toMatchObject({ value: 3000, other: { kind: 'slab', id: slabId } });
    expect(gap(d, 'right')).toMatchObject({ value: 5000, other: { kind: 'slab' } });
    const [hole] = f.run('slabOpening.create', {
      storeyId: f.storeyId,
      slabIds: [slabId],
      rect: { a: vec(4500, 1500), b: vec(5500, 2500) },
    });
    expect(gap(d, 'right')).toMatchObject({ value: 1500, other: { kind: 'slabOpening', id: hole } });
  });

  it('vybraná vpusť se posouvá, kopíruje a maže společnou službou, z desky ven nejde; s deskou jde jednou', () => {
    const { f, r, a, at } = roofScene();
    const move = (p: object) => f.editor.execute('selection.move', p);
    expect(move({ drainIds: [a], vector: { x: 500, y: 0, z: 0 } }).ok).toBe(true);
    expect(at(a).x).toBe(3500);
    expect(move({ drainIds: [a], vector: { x: -9000, y: 0, z: 0 } }).ok).toBe(false);
    // Celá střecha i s atikou: vpusť veze deska, podruhé se neposune.
    const all = { drainIds: [a], slabIds: [r.slabId], wallIds: r.wallIds };
    f.run('selection.move', { ...all, vector: { x: 100, y: 0, z: 0 } });
    expect(at(a).x).toBe(3600);
    // Deska navázaná na atiku sama stojí – vybraná vpusť se posune.
    f.run('selection.move', { drainIds: [a], slabIds: [r.slabId], vector: { x: 100, y: 0, z: 0 } });
    expect(at(a).x).toBe(3700);
    f.run('selection.copy', { drainIds: [a], vector: { x: 0, y: 1000, z: 0 } });
    expect(Object.keys(f.model.drains)).toHaveLength(3);
    f.run('selection.delete', { drainIds: [a] });
    expect(f.model.drains[a]).toBeUndefined();
  });

  it('klik do značky vpusť najde, vedle ní a se zamčenou deskou ne', () => {
    const { f, r, a } = roofScene();
    const view = Object.values(f.model.views).find((v) => v.storeyId === r.roofStoreyId)!;
    expect(drainsAt(f.model, view, vec(3020, 4010), 0)).toEqual([a]);
    expect(drainsAt(f.model, view, vec(4000, 4000), 0)).toEqual([]);
    f.run('view.hideElements', { viewId: view.id, elementIds: [r.slabId] });
    expect(drainsAt(f.model, f.model.views[view.id]!, vec(3020, 4010), 0)).toEqual([]);
  });
});

function electroScene() {
  const f = fixture();
  const walls = room(f, 6000, 4000);
  const type = (name: string) => Object.values(f.model.electroTypes).find((t) => t.name.startsWith(name))!.id;
  const lamp = (x: number, y: number, angle = 0) =>
    f.run('electro.create', {
      typeId: type('Svítidlo stropní'),
      storeyId: f.storeyId,
      point: vec(x, y),
      angle,
    })[0]!;
  const socket = (wallId: string, x: number, y: number) =>
    f.run('electro.create', { typeId: type('Zásuvka'), wallId, point: vec(x, y) })[0]!;
  return { f, walls, lamp, socket, el: (id: string) => f.model.electroElements[id]!, ...tools(f) };
}

describe(`${T} 2: svítidlo na stropě`, () => {
  it('měří osově k lícům stěn a ke svítidlu v řadě; přepis ho posune jen v tom směru', () => {
    const { walls, lamp, gap, set, el } = electroScene();
    const [a, b] = [lamp(1500, 2000), lamp(4500, 2000)];
    expect(gap(a, 'left')).toMatchObject({ other: { kind: 'wall', id: walls[0] } });
    expect(gap(a, 'left')!.value).toBeCloseTo(1500, 3);
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'electro', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(3000, 3);
    expect(gap(a, 'back')!.value).toBeCloseTo(2000, 3);
    expect(set(a, 'back', 1200).ok).toBe(true);
    expect(el(a).host).toMatchObject({ point: { x: 1500, y: 2800 } });
    // Mimo řadu se měří ke stěně.
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'wall', id: walls[2] } });
  });

  it('otočené svítidlo měří na výkrese dál vlevo a vpravo', () => {
    const { lamp, gap } = electroScene();
    expect(gap(lamp(1500, 1000, 90), 'left')!.value).toBeCloseTo(1500, 3);
  });
});

describe(`${T} 3: zásuvka na stěně`, () => {
  it('měří jen po stěně: roh, ostění otvoru, sousední prvek téhož líce; výška zůstane', () => {
    const { f, walls, socket, gap, sides, set, el } = electroScene();
    // Horní stěna (y = 4000): při pohledu z místnosti je vlevo menší x.
    const a = socket(walls[1], 1000, 3990);
    expect(sides(a).sort()).toEqual(['left', 'right']);
    expect(gap(a, 'left')!.value).toBeCloseTo(1000, 3);
    expect(gap(a, 'left')!.other).toEqual({ kind: 'wall', id: walls[0] });
    expect(gap(a, 'right')!.other).toEqual({ kind: 'wall', id: walls[2] });
    const b = socket(walls[1], 3000, 3990);
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'electro', id: b } });
    const [door] = f.run('opening.create', { wallId: walls[1], offset: 1500, width: 800, height: 2000 });
    expect(gap(a, 'right')!.value).toBeCloseTo(500, 3);
    expect(gap(a, 'right')!.other).toEqual({ kind: 'opening', id: door });
    expect(gap(b, 'left')!.value).toBeCloseTo(700, 3);
    f.run('electro.update', { elementId: a, height: 450 });
    expect(set(a, 'right', 200).ok).toBe(true);
    expect(gap(a, 'right')!.value).toBeCloseTo(200, 3);
    expect(gap(a, 'left')!.value).toBeCloseTo(1300, 3);
    expect(el(a).height).toBe(450);
    expect(set(a, 'front', 200).ok).toBe(false);
  });

  it('prvek na druhém líci není soused, příčka dosedající na líc ano', () => {
    const { f, walls, socket, gap } = electroScene();
    const a = socket(walls[1], 1000, 3990);
    const out = socket(walls[1], 2000, 4400);
    expect(f.model.electroElements[out]!.host).not.toMatchObject({
      side: (f.model.electroElements[a]!.host as { side: string }).side,
    });
    expect(gap(a, 'right')!.other.id).toBe(walls[2]);
    const partition = f.line(vec(4000, 0), vec(4000, 4000));
    expect(gap(a, 'right')!.other).toEqual({ kind: 'wall', id: partition });
    expect(gap(a, 'right')!.value).toBeGreaterThan(2500);
    expect(gap(a, 'right')!.value).toBeLessThan(3001);
    // Vnější líc nároží: ke konci líce, ne k vzdálené stěně.
    expect(gap(out, 'left')!.value + gap(out, 'right')!.value).toBeCloseTo(6600, 0);
  });
});
