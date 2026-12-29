// Fáze (rozhodnutí 6, revize 12-29): nové a bourané ve stavbě nikdy nestojí spolu – nové schodiště neomezí strop,
// který se bourá, a bourané schodiště neproráží strop nový. Stávající se potká s obojím.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { vec } from '../geometry/index.ts';
import type { Status } from '../model/types.ts';
import { allRailings, railingGeometry } from '../railing/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { stairChecks } from './checks.ts';
import { stairGeometry } from './geometry.ts';
import { stairNumberOffset } from './numbering.ts';
import { stairHoles } from './opening.ts';

const R = 'rozhodnutí 6 (stavy prvků)';

function house(slab: Status, stair: Status) {
  const f = fixture();
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const typeId = must(Object.keys(f.model.slabTypes)[0]);
  const rect = { a: vec(-1000, -3000), b: vec(9000, 3000) };
  const [slabId = ''] = f.run('slab.create', { storeyId: up, typeId, rect, status: slab });
  const [stairId = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
    width: 1000,
  });
  f.run('stair.update', { stairId, status: stair });
  return { f, slabId, stairId, up, typeId, rect };
}

const MEET: [Status, Status, number][] = [
  ['new', 'new', 1],
  ['existing', 'new', 1],
  ['existing', 'demolished', 1],
  ['existing', 'existing', 1],
  ['demolished', 'demolished', 1],
  ['demolished', 'new', 0],
  ['new', 'demolished', 0],
];

describe(`${R}: schodiště a strop různých fází`, () => {
  it.each(MEET)(`${R}: strop %s, schodiště %s – otvorů %i a podchodná výška vyhoví`, (slab, stair, holes) => {
    const { f, stairId } = house(slab, stair);
    expect(stairHoles(f.model, stairId)).toHaveLength(holes);
    for (const h of stairHoles(f.model, stairId)) expect(h.status).toBe(stair);
    const s = must(f.model.stairs[stairId]);
    const g = stairGeometry(f.model, s);
    if (typeof g === 'string') throw new Error(g);
    const head = must(stairChecks(f.model, s, g).find((c) => c.key === 'headroom'));
    expect(head.ok, head.text).toBe(true);
  });

  it(`${R}: výměna stropu – bouraný si otvor nechá, nový dostane svůj; Zpět vrátí obojí`, () => {
    const { f, slabId, stairId, up, typeId, rect } = house('existing', 'existing');
    const before = f.model;
    f.run('slab.update', { slabIds: [slabId], status: 'demolished' });
    const [next = ''] = f.run('slab.create', { storeyId: up, typeId, rect, status: 'new' });
    const hosts = stairHoles(f.model, stairId).flatMap((h) => h.hostIds);
    expect([...hosts].sort()).toEqual([slabId, next].sort());
    // Bourá-li se i schodiště, nový strop je bez otvoru.
    f.run('stair.update', { stairId, status: 'demolished' });
    expect(stairHoles(f.model, stairId).flatMap((h) => h.hostIds)).toEqual([slabId]);
    f.editor.undo();
    f.editor.undo();
    f.editor.undo();
    expect(f.model).toEqual(before);
  });
});

it(`${R}: čísla stupňů nového schodiště nenavazují na bourané pod ním, ale na nové`, () => {
  const f = fixture();
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const stair = (storeyId: string, risers: number, status: Status) => {
    const at = { storeyId, shape: 'straight', origin: vec(0, 0), width: 1000 };
    const [stairId = ''] = f.run('stair.createPreset', at);
    f.run('stair.update', { stairId, status });
    f.run('stair.setDivision', { stairId, risers });
    return stairId;
  };
  stair(f.storeyId, 20, 'demolished');
  const id = stair(up, 18, 'new');
  const offset = () => {
    const s = must(f.model.stairs[id]);
    const g = stairGeometry(f.model, s);
    return typeof g === 'string' ? g : stairNumberOffset(f.model, s, g);
  };
  expect(offset()).toBe(0);
  stair(f.storeyId, 17, 'new');
  expect(offset()).toBe(17);
});

describe(`${R}: hloubka pod zábradlím`, () => {
  it.each<[Status, Status, number]>([
    ['existing', 'new', 500],
    ['demolished', 'demolished', 500],
    ['demolished', 'new', 3000],
    ['new', 'demolished', 3000],
  ])(`${R}: plošina %s pod zábradlím %s – volná hloubka %i mm`, (slab, rail, depth) => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const typeId = must(Object.keys(f.model.slabTypes)[0]);
    const rect = { a: vec(-4000, -4000), b: vec(4000, 4000) };
    f.run('slab.create', { storeyId: up, typeId, rect, topOffset: -500, status: slab });
    const [id = ''] = f.run('railing.create', {
      storeyId: up,
      segments: [{ kind: 'free', points: [vec(0, 0), vec(2000, 0)] }],
    });
    f.run('railing.update', { railingId: id, status: rail });
    const g = railingGeometry(f.model, must(allRailings(f.model)[0]));
    if (typeof g === 'string') throw new Error(g);
    expect(Math.round(g.depth)).toBe(depth);
  });
});
