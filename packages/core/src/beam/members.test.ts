import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import type { Beam } from './types.ts';

/** Vaznice v ose y = 2000 (horní líc 2900, průřez 160/200) a sloupek pod ní v x = 3000. */
function stolice() {
  const f = beamProject();
  const purlin = f.beam({
    role: 'purlin',
    start: { x: 0, y: 2000, z: 2900 },
    end: { x: 10000, y: 2000, z: 2900 },
    vAlign: 'top',
  });
  const [post] = f.run('beam.post', { storeyId: f.storeyId, point: { x: 3000, y: 2000 }, topId: purlin });
  return { ...f, purlin, post: post as string };
}

/** Dvě protilehlé krokve v x = 2500 (od okapu y = 0 / 8000 ke hřebeni y = 4000, z 0 → 4000). */
function rafters() {
  const f = beamProject();
  const r = (y0: number, x = 2500) =>
    f.beam({ role: 'rafter', start: { x, y: y0, z: 0 }, end: { x, y: 4000, z: 4000 }, vAlign: 'bottom' });
  return { ...f, a: r(0), b: r(8000), r };
}

const P = 'připomínky krov 2026-11-29';

describe(`${P} / pásek je parametrický`, () => {
  it(`${P} / pásek si uloží sloupek, vaznici, stranu, úhel a výšku napojení na sloupek`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', {
      postId: f.post,
      purlinId: f.purlin,
      side: 1,
      angle: 45,
      footHeight: 1800,
    });
    expect(f.get(id as string).place).toEqual({
      kind: 'brace',
      postId: f.post,
      purlinId: f.purlin,
      side: 1,
      angle: 45,
      footHeight: 1800,
    });
  });

  it(`${P} / beam.setBrace změní úhel, výšku napojení i stranu hotového pásku`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin, side: 1 });
    // Pásek 120/120, 45°: osa na líci sloupku 1500 + 60 / cos 45° = 1584,9; k vaznici (2700) 1115,1 mm.
    f.run('beam.setBrace', { beamIds: [id], footHeight: 1500 });
    expect(f.get(id as string).end.x).toBe(4185.1);
    // 60°: osa na líci 1500 + 60 / cos 60° = 1620, převýšení 1080, spoj 70 + 1080 / tg 60° = 693,5 od osy.
    f.run('beam.setBrace', { beamIds: [id], angle: 60 });
    const b1 = f.get(id as string);
    expect([b1.start.z, b1.end.z, b1.end.x]).toEqual([1620, 2700, 3693.5]);
    f.run('beam.setBrace', { beamIds: [id], side: -1 });
    expect(f.get(id as string).end.x).toBe(2306.5);
    expect(f.ed.execute('beam.setBrace', { beamIds: [id], angle: 85 }).ok).toBe(false);
  });

  it(`${P} / pásek sleduje posun sloupku po vaznici i zvednutí vaznice`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin, side: 1 });
    const z0 = f.get(id as string).end.z;
    f.run('beam.move', { beamIds: [f.post], vector: { x: 500, y: 0 } });
    expect([f.get(id as string).start.x, f.get(id as string).end.x]).toEqual([3570, 4385.1]);
    // Pokyn 2026-11-30: výška napojení na sloupek zůstane, pásek se k vyšší vaznici prodlouží.
    const zLow = f.get(id as string).start.z;
    f.run('beam.move', { beamIds: [f.purlin], vector: { x: 0, y: 0, z: 200 } });
    expect([f.get(id as string).start.z, f.get(id as string).end.z]).toEqual([zLow, z0 + 200]);
    expect(f.get(id as string).end.x).toBe(4585.1);
  });

  it(`${P} / pásek bez uloženého umístění (starší) dostane umístění ze zakončení konců`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin, side: 1, footHeight: 1600 });
    // Ruční posun umístění zruší (zakončení k prvkům zůstanou) – jako pásek ze starší verze.
    f.run('beam.move', { beamIds: [id], vector: { x: 0, y: 0 } });
    expect(f.get(id as string).place).toBeUndefined();
    f.run('beam.setBrace', { beamIds: [id], angle: 50 });
    const b = f.get(id as string);
    expect(b.place).toMatchObject({ kind: 'brace', side: 1, angle: 50, footHeight: 1600 });
  });

  it(`${P} / smazání vaznice zruší umístění pásku, pásek zůstane`, () => {
    const f = stolice();
    const [id] = f.run('beam.brace', { postId: f.post, purlinId: f.purlin });
    f.run('selection.delete', { beamIds: [f.purlin] });
    expect(f.get(id as string).place).toBeUndefined();
  });
});

describe(`${P} / kleština a výměna jsou parametrické`, () => {
  it(`${P} / beam.setCollar změní výšku obou fošen páru`, () => {
    const f = rafters();
    const pair = f.run('beam.collarPair', { rafterIds: [f.a, f.b], z: 2400 });
    f.run('beam.setCollar', { beamIds: [pair[0]], z: 3000 });
    const [c0, c1] = pair.map((id) => f.get(id));
    expect([c0?.start.z, c1?.start.z]).toEqual([3000, 3000]);
    // Krokev 45°: ve výšce 3000 je osa 3000 mm od okapu → konce y = 3000 a 5000.
    expect([c0?.start.y, c0?.end.y]).toEqual([3000, 5000]);
  });

  it(`${P} / posun krokví kleštiny i výměnu přepočítá`, () => {
    const f = rafters();
    const pair = f.run('beam.collarPair', { rafterIds: [f.a, f.b], z: 2400 });
    const c = f.r(0, 3500);
    const d = f.r(8000, 3500);
    const [t] = f.run('beam.trimmer', { rafterIds: [f.a, c], at: { x: 2500, y: 1000 } });
    f.run('beam.move', { beamIds: [f.a, f.b], vector: { x: 300, y: 0 } });
    expect(pair.map((id) => f.get(id).start.x).sort((p, q) => p - q)).toEqual([2730, 2870]);
    expect((f.get(t as string) as Beam).start.x).toBe(2800);
    expect(d).toBeTruthy();
  });
});

describe(`${P} / kóty krovu řídí polohu trámů`, () => {
  it(`${P} / číslo kóty v půdorysu posune trám (vybraný odkaz), umístění se zruší`, () => {
    const f = stolice();
    const other = f.beam({
      role: 'purlin',
      start: { x: 0, y: 5000, z: 2900 },
      end: { x: 10000, y: 5000, z: 2900 },
    });
    const [dim] = f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: f.purlin, edge: 4 },
        { outline: 'beam', ownerId: other, edge: 4 },
      ],
      offset: 500,
    });
    f.run('dimension.setValue', { dimensionId: dim, value: 3500, moveRef: 1 });
    expect(f.get(other).start.y).toBe(5500);
    // Sloupek je kótou posunutý po vaznici – vršek drží zakončení k vaznici.
    const [d2] = f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: f.post, edge: 0 },
        { outline: 'beam', ownerId: other, edge: 4 },
      ],
      offset: 500,
    });
    expect(f.ed.execute('dimension.setValue', { dimensionId: d2, value: 3000, moveRef: 0 }).ok).toBe(true);
  });

  it(`${P} / číslo kóty v řezu posune trám svisle i po výkrese`, () => {
    const f = stolice();
    const [sec] = f.run('section.create', { start: { x: 3000, y: -1000 }, end: { x: 3000, y: 6000 } });
    const other = f.beam({
      role: 'purlin',
      start: { x: 0, y: 5000, z: 2900 },
      end: { x: 10000, y: 5000, z: 2900 },
      vAlign: 'top',
    });
    const [h] = f.run('sectionDim.create', {
      sectionId: sec,
      a: { kind: 'storey', storeyId: f.storeyId },
      b: { kind: 'edge', elementId: other, edge: 'top' },
      offset: 8000,
    });
    f.run('sectionDim.setValue', { dimId: h, value: 3100 });
    expect(f.get(other).start.z).toBe(3100);
    const [w] = f.run('sectionDim.create', {
      sectionId: sec,
      a: { kind: 'side', elementId: f.purlin, side: 'axis' },
      b: { kind: 'side', elementId: other, side: 'axis' },
      offset: 4000,
    });
    f.run('sectionDim.setValue', { dimId: w, value: 2500 });
    expect(f.get(other).start.y).toBe(4500);
    f.run('sectionDim.setValue', { dimId: w, value: 2000, moveRef: 'a' });
    expect(f.get(f.purlin).start.y).toBe(2500);
    f.run('sectionDim.update', { dimId: w, locked: true });
    expect(f.ed.execute('sectionDim.setValue', { dimId: w, value: 2200 }).ok).toBe(false);
  });
});
