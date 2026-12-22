// Oprava úrovně podlaží se zachováním konstrukcí (nález 2026-12-22: „Nastavit výšku podlaží“ u trámu mimo
// podlaží zvedlo podlaží i s trámem, upozornění zůstalo a další klik zvedal podlaží znovu).
import { describe, expect, it } from 'vitest';
import { beamOffStorey, storeyElevationFromSlabBelow } from '../../beam/storey-check.ts';
import type { Beam } from '../../beam/types.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import { sequentialIds } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { roofSolidsCut } from '../../roof/solids.ts';
import { slabLevels } from '../../slab/geometry.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { wallHeight } from '../../wall-height/resolve.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const P = 'základ 12 / oprava úrovně podlaží';
// Data jsou na 0,01 mm; posun 0,003 drží hodnoty …,05 mimo hranici zaokrouhlení.
const r = (v: number) => Math.round((v + 0.003) * 10) / 10 + 0;

/** Skutečná poloha konstrukcí modelu (výšky nad ±0,000). */
function real(m: Model) {
  const z0 = (id: string) => m.storeys[id]?.elevation ?? 0;
  const of = (e: Model['elements'][string]): unknown => {
    if (e.category === 'wall') {
      const h = wallHeight(m, e);
      return [h.bottom, h.top, h.roofTop?.min ?? 0].map(r);
    }
    if (e.category === 'slab') return Object.values(slabLevels(m, e)).map(r);
    if (e.category === 'beam') return [e.start, e.end].map((p) => [p.x, p.y, p.z + z0(e.storeyId)].map(r));
    if (e.category === 'roof')
      return JSON.parse(JSON.stringify(roofSolidsCut(m, e)), (_k, v) => (typeof v === 'number' ? r(v) : v));
    return null;
  };
  return {
    elements: Object.fromEntries(Object.values(m.elements).map((e) => [e.id, of(e)])),
    windows: Object.values(m.slabOpenings).map((o) => o.outline.map((p) => [r(p.x), r(p.y)])),
  };
}

function scene(key: string) {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(findSample(key)!, newId), { registry: createCoreRegistry(), newId });
  return ed;
}

describe(P, () => {
  it(`${P}: trám 5200 nad podlažím 0, strop 4000 → podlaží 4000, trám na místě, nic dalšího se nenabízí`, () => {
    const ed = scene('panel-tramu');
    const run = (n: string, p: unknown) => {
      const x = ed.execute(n, p);
      if (!x.ok) throw new Error(x.error.message);
      return x.created;
    };
    const [upper] = run('storey.create', { name: 'Strop', elevation: 4000, height: 3000 });
    const rect = { a: { x: 14000, y: -4000 }, b: { x: 20000, y: 4000 } };
    const typeId = Object.keys(ed.model.slabTypes)[0];
    run('slab.create', { storeyId: upper, typeId, rect, topOffset: 0, slabFunction: 'structure' });
    const beams = () => Object.values(ed.model.elements).filter((e): e is Beam => e.category === 'beam');
    const off = beams().find((b) => beamOffStorey(ed.model, b))!;
    expect(storeyElevationFromSlabBelow(ed.model, off)).toBe(4000);
    const before = ed.model;
    run('storey.update', { storeyId: off.storeyId, elevation: 4000, keepElements: true });
    const now = ed.model.elements[off.id] as Beam;
    expect(ed.model.storeys[off.storeyId]?.elevation).toBe(4000);
    expect(ed.model.storeys[upper!]?.elevation).toBe(4000);
    expect(now.start.z).toBe(off.start.z - 4000);
    expect(beamOffStorey(ed.model, now)).toBe(false);
    expect(storeyElevationFromSlabBelow(ed.model, now)).toBeNull();
    expect(real(ed.model)).toEqual(real(before));
    expect(checkIntegrity(ed.model)).toEqual(checkIntegrity(before));
    ed.undo();
    expect(ed.model).toBe(before);
  });

  for (const key of ['vikyr', 'vikyr-strecha', 'krov-vazby', 'stresni-okna'])
    for (const d of [900, -700])
      it(`${P}: scéna ${key}, podlaží o ${d} – stěny, desky, střechy, vikýře, okna i krov zůstanou na místě`, () => {
        const ed = scene(key);
        const roof = Object.values(ed.model.elements).find((e) => e.category === 'roof')!;
        const s = ed.model.storeys[roof.storeyId]!;
        const before = ed.model;
        const x = ed.execute('storey.update', {
          storeyId: s.id,
          elevation: s.elevation + d,
          keepElements: true,
        });
        expect(x).toMatchObject({ ok: true });
        expect(real(ed.model)).toEqual(real(before));
        // Další přepočet (nesouvisející příkaz) s konstrukcemi také nehne.
        ed.execute('storey.update', { storeyId: s.id, height: s.height + 10 });
        expect(real(ed.model).windows).toEqual(real(before).windows);
        const dormers = Object.values(ed.model.dormers).map((y) => y.id);
        const parts = Object.values(ed.model.elements).filter((e) =>
          dormers.includes(e.generator?.generatorId ?? ''),
        );
        expect(parts.filter((e) => e.generator?.locked)).toEqual([]);
      });

  it(`${P}: podlaží přeskočí jiné – vršky „podlaží + N“ míří dál na totéž podlaží a výšku drží`, () => {
    const f = fixture();
    const [attic] = f.run('storey.create', { name: 'Krov', elevation: 0.5, height: 3000 });
    const [second] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const top = (n: number) => ({
      baseStoreyId: f.storeyId,
      baseOffset: 0,
      top: { kind: 'storey', storeys: n, offset: -200 },
    });
    const low = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 }, { height: top(2) });
    const toAttic = f.line(
      { x: 0, y: 5000 },
      { x: 4000, y: 5000 },
      {
        height: { ...top(1), top: { kind: 'storey', storeys: 1, offset: 2500 } },
      },
    );
    const own = f.run('wall.create', {
      storeyId: attic,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: { x: 0, y: 9000 }, end: { x: 4000, y: 9000 } },
      height: { baseStoreyId: attic, baseOffset: 6000, top: { kind: 'storey', storeys: 2, offset: 1000 } },
    })[0]!;
    const before = real(f.model);
    f.run('storey.update', { storeyId: attic, elevation: 6000, keepElements: true });
    expect(real(f.model)).toEqual(before);
    expect(f.model.storeys[second!]?.elevation).toBe(3000);
    expect(f.wall(low).height.top).toMatchObject({ kind: 'storey', storeys: 1, offset: -200 });
    expect(f.wall(toAttic).height.top).toMatchObject({ kind: 'storey', storeys: 2 });
    expect(f.wall(own).height).toMatchObject({ baseOffset: 0.5, top: { kind: 'storey', storeys: 1 } });
  });

  it(`${P}: čelo vikýře moc hluboko pod novou podlahou se odmítne; nepoužitá výška kleštin nejde pod 0`, () => {
    const make = () => {
      const f = fixture();
      const [roofId] = f.run('roof.create', {
        storeyId: f.storeyId,
        typeId: Object.keys(f.model.roofTypes)[0],
        rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
        shape: 'gable',
        slope: 45,
        refOffset: 3000,
      });
      const fix = (elevation: number) => {
        const r = f.editor.execute('storey.update', { storeyId: f.storeyId, elevation, keepElements: true });
        return r.ok ? '' : r.error.message;
      };
      return { f, roofId, fix };
    };
    const a = make();
    a.f.run('dormer.create', {
      roofId: a.roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      eaveDistance: 0,
      frontBase: 3000,
      frontHeight: 2600,
    });
    const before = a.f.model;
    expect(a.fix(4500)).toMatch(/Čelo vikýře by začínalo -1500 mm/);
    expect(a.f.model).toBe(before);
    expect(a.fix(2500)).toBe('');
    const b = make();
    b.f.run('roofFrame.create', { roofId: b.roofId, collars: false, collarHeight: 4000 });
    expect(b.fix(4500)).toBe('');
    expect(Object.values(b.f.model.roofFrames)[0]?.settings.collarHeight).toBe(0);
  });

  it(`${P}: podlaží s místností nebo vybavením se odmítne a tlačítko se nenabídne; bez keepElements jde vše s podlažím`, () => {
    const f = fixture();
    const [b] = f.run('beam.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.beamTypes)[0],
      role: 'beam',
      start: { x: 0, y: 0, z: 5200 },
      end: { x: 3000, y: 0, z: 5200 },
    });
    f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    f.line({ x: 4000, y: 0 }, { x: 4000, y: 3000 });
    f.line({ x: 4000, y: 3000 }, { x: 0, y: 3000 });
    f.line({ x: 0, y: 3000 }, { x: 0, y: 0 });
    f.run('room.create', { storeyId: f.storeyId, point: { x: 2000, y: 1500 } });
    const x = f.editor.execute('storey.update', {
      storeyId: f.storeyId,
      elevation: 4000,
      keepElements: true,
    });
    expect(!x.ok && x.error.message).toMatch(/místnosti nebo vybavení/);
    expect(storeyElevationFromSlabBelow(f.model, f.model.elements[b!] as Beam)).toBeNull();
    f.run('storey.update', { storeyId: f.storeyId, elevation: 500 });
    expect((f.model.elements[b!] as Beam).start.z).toBe(5200);
  });
});
