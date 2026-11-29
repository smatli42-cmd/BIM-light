// AI scénář K3 – ruční kreslení krovu v řezu (zadání koordinátora 2026-11-29): jen JSON voláními nástrojů,
// stejný výsledek jako nástroj Trám v okně řezu – vaznice průřezem, sloupek tažením od stropu (připojí se
// k vaznici i stropu), pásky, kóta, skupina vazby zkopírovaná 6× po 4200, změna výšky vaznice ve všech
// kopiích; výměna, ocelový profil a dotazy beam.ends / beamType.list.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface End {
  end: string;
  cut: { kind: string; elementId?: string };
  point: { x: number; y: number; z: number };
}
interface BeamRow {
  id: string;
  role: string;
  mass: number;
  profile: { kind: string };
}

function setup() {
  const c = start();
  const slabType = must(
    c.ai
      .call<{ id: string; slabFunction: string }[]>('slabType.list')
      .find((t) => t.slabFunction === 'structure'),
  ).id;
  const [slab] = c.ai.call<string[]>('slab.create', {
    storeyId: c.storeyId,
    typeId: slabType,
    rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 30000 } },
    topOffset: 0,
  });
  const [sec] = c.ai.call<string[]>('section.create', {
    start: { x: 0, y: 3000 },
    end: { x: 8000, y: 3000 },
  });
  const inSec = (p: Record<string, unknown>) =>
    c.ai.call<string[]>('beam.inSection', { sectionId: sec, storeyId: c.storeyId, ...p });
  const ends = (beamId: string) => c.ai.call<End[]>('beam.ends', { beamId });
  return { ...c, slab: must(slab), sec: must(sec), inSec, ends };
}

describe('AI scénář K3: stojatá stolice v řezu', () => {
  it('K3 / vaznice, sloupek, pásky, kóta, vazba 6× po 4200 a změna výšky vaznice ve všech kopiích', () => {
    const c = setup();
    const [purlin] = c.inSec({ a: { u: 4000, z: 2600 }, role: 'purlin', vAlign: 'top', length: 4200 });
    const [post] = c.inSec({ a: { u: 4000, z: 0 }, b: { u: 4000, z: 2400 }, role: 'post' });
    expect(c.ends(must(post)).map((e) => e.cut.elementId)).toEqual([c.slab, purlin]);
    const braces = [1, -1].map((side) =>
      must(c.ai.call<string[]>('beam.brace', { postId: post, purlinId: purlin, side })[0]),
    );
    const [dim] = c.ai.call<string[]>('levelDim.create', {
      sectionId: c.sec,
      ref: { kind: 'edge', elementId: purlin, edge: 'top' },
      at: 4500,
    });
    expect(dim).toBeDefined();
    const [groupId] = c.ai.call<string[]>('group.create', {
      memberIds: [purlin, post, ...braces],
      name: 'Vazba V1',
    });
    c.ai.call('group.copy', { groupId, vector: { x: 0, y: 4200 }, count: 6, linked: true });
    c.ai.call('beam.move', { beamIds: [purlin], vector: { x: 0, y: 0, z: 200 } });
    const rows = c.ai.call<BeamRow[]>('beam.list');
    const tops = rows
      .filter((r) => r.role === 'post' || r.role === 'brace')
      .map((r) => Math.round(must(c.ends(r.id)[1]).point.z));
    expect(tops).toHaveLength(21);
    expect(new Set(tops)).toEqual(new Set([2600]));
  });

  it('K3 / výměna mezi krokvemi a kleštiny tažením v řezu (párová dvojice)', () => {
    const c = setup();
    const rafter = (y: number, x0: number, x1: number) =>
      must(
        c.ai.call<string[]>('beam.create', {
          storeyId: c.storeyId,
          role: 'rafter',
          start: { x: x0, y, z: 0 },
          end: { x: x1, y, z: 4000 },
        })[0],
      );
    const [left, right, next] = [rafter(3000, 0, 4000), rafter(3000, 8000, 4000), rafter(4000, 0, 4000)];
    const [t] = c.ai.call<string[]>('beam.trimmer', { rafterIds: [left, next], at: { x: 2000, y: 3500 } });
    expect(c.ends(must(t)).map((e) => e.cut.elementId)).toEqual([left, next]);
    const pair = c.inSec({ a: { u: 2500, z: 2500 }, b: { u: 5500, z: 2500 }, role: 'collar' });
    expect(pair).toHaveLength(2);
    expect(c.ends(must(pair[0])).map((e) => e.cut.elementId)).toEqual([left, right]);
  });

  it('K3 / ocelový profil: typ IPE z knihovny, hmotnost v beam.list, vlastní jekl příkazem', () => {
    const c = setup();
    const types = c.ai.call<{ id: string; profile: { kind: string }; area: number }[]>('beamType.list');
    expect(types.find((t) => t.id === 'beam-type-ipe-200')?.profile.kind).toBe('ipe');
    const [b] = c.ai.call<string[]>('beam.create', {
      storeyId: c.storeyId,
      typeId: 'beam-type-ipe-200',
      start: { x: 0, y: 0, z: 2600 },
      end: { x: 5000, y: 0, z: 2600 },
    });
    const row = must(c.ai.call<BeamRow[]>('beam.list').find((r) => r.id === b));
    expect([row.profile.kind, Math.round(row.mass)]).toEqual(['ipe', 107]);
    const [rhs] = c.ai.call<string[]>('beamType.create', {
      width: 80,
      height: 80,
      profile: { kind: 'rhs', t: 4 },
      materialId: 'mat-steel-s235',
    });
    expect(c.ai.call<{ id: string; area: number }[]>('beamType.list').find((t) => t.id === rhs)?.area).toBe(
      1216,
    );
  });

  it('pokyn uživatele 2026-11-29 / schéma krovu: generátor předvolbou standing2 – 2 vaznice na sloupcích, vzpěry, kleštiny, hambalek', () => {
    const c = setup();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
      shape: 'gable',
      slope: 40,
      refOffset: 900,
    });
    c.ai.call('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 3500 });
    const roles = c.ai.call<BeamRow[]>('beam.list').map((r) => r.role);
    for (const r of ['wallplate', 'rafter', 'purlin', 'collar', 'collarBeam', 'post', 'strut'])
      expect(roles).toContain(r);
    expect(roles.filter((r) => r === 'purlin')).toHaveLength(2);
  });
});
