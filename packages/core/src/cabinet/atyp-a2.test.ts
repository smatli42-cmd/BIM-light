// Šatní tyče (navrh-atyp-nabytek-2 kap. 5 A2 příklady 1–3, 3.7, Rozhodl Code 6; akceptační list
// docs/STAV-nabytek-atyp.md A2).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { dimSegments } from './dim-anchors.ts';
import { cabinetFittings } from './handles.ts';
import { railDragZ } from './rail-drag.ts';
import { cabinetRails, pulloutLength } from './rails.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A2';

/** Šatna: přihrádka 1 000 × 2 200 (korpus 18 mm, bez soklu a polic), hloubka 600 s dvířky. */
function wardrobe() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1036, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 1 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  return { f, id: cid, c };
}

describe(`${P} – šatní tyče`, () => {
  it(`${P} příklad 1: dvě pevné tyče s osou 1 000 a 2 000 nad podlahou v jedné přihrádce`, () => {
    const { f, id, c } = wardrobe();
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [
        { kind: 'fixed', floor: 1000 },
        { kind: 'fixed', floor: 2000 },
      ],
    });
    const rails = cabinetRails(c());
    expect(rails.map((r) => r.z)).toEqual([1000, 2000]);
    expect(rails.map((r) => r.length)).toEqual([996, 996]);
    expect(rails.map((r) => r.id)).toEqual(['rail:r:t1', 'rail:r:t2']);
  });

  it(`${P} příklad 1: výška se ukládá od spodku skříně, v dotazu i nad podlahou`, () => {
    const { f, id, c } = wardrobe();
    f.run('cabinet.update', { cabinetId: id, elevation: 100 });
    f.run('cabinet.setRails', { cabinetId: id, path: [], rails: [{ kind: 'fixed', floor: 1700 }] });
    expect(c().spaces?.kind === 'panel' && c().spaces).toMatchObject({ rails: [{ id: 't1', z: 1600 }] });
    const q = f.editor.query('cabinet.spaces', { cabinetId: id });
    expect(q.ok && (q.data as { spaces: { rails: unknown[] }[] }).spaces[0]?.rails).toEqual([
      { id: 't1', kind: 'fixed', z: 1600, floor: 1700, length: 996 },
    ]);
  });

  it(`${P} příklad 1: tah tyče po 10 mm, přichycení k 1 700 / 2 000 nad podlahou, Alt po 1 mm`, () => {
    const { f, id, c } = wardrobe();
    f.run('cabinet.setRails', { cabinetId: id, path: [], rails: [{ kind: 'fixed', floor: 2000 }] });
    expect(railDragZ(c(), 'rail:r:t1', 1873, false, 8)?.z).toBe(1870);
    expect(railDragZ(c(), 'rail:r:t1', 1706, false, 8)).toEqual({ z: 1700, label: 'osa 1 700 nad podlahou' });
    expect(railDragZ(c(), 'rail:r:t1', 1706, true, 8)?.z).toBe(1706);
    // Nad přihrádku tyč nevyjede (horní deska 2 218, půl tyče 15).
    expect(railDragZ(c(), 'rail:r:t1', 2400, false, 8)?.z).toBe(2203);
  });

  it(`${P} příklad 1: kóta k ose tyče je řídicí – přepis posune tyč, jeden krok Zpět`, () => {
    const { f, id, c } = wardrobe();
    f.run('cabinet.setRails', { cabinetId: id, path: [], rails: [{ kind: 'fixed', floor: 1000 }] });
    // Svislá kóta v čele: spodek skříně (volný bod) → osa tyče.
    f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(500, 0), vec(500, 1000)],
      offset: 300,
      attach: true,
    });
    const d = c().dims?.[0];
    expect(d?.anchors?.[1]).toEqual({ board: 'rail:r:t1', edge: 'z0', axis: true });
    f.run('cabinet.setDimValue', { cabinetId: id, dimId: d!.id, value: 1100, move: 'rail:r:t1' });
    expect(cabinetRails(c())[0]?.z).toBe(1100);
    expect(dimSegments(c(), c().dims![0]!)![0]!.value).toBe(1100);
    f.editor.undo();
    expect(cabinetRails(c())[0]?.z).toBe(1000);
  });

  it(`${P} příklad 2: výsuvná tyč v hloubce 600 → délka 450, kolmo k čelu pod horní deskou`, () => {
    const { f, id, c } = wardrobe();
    f.run('cabinet.setRails', { cabinetId: id, path: [], rails: [{ kind: 'pullout' }] });
    const [r] = cabinetRails(c());
    expect(r?.length).toBe(450);
    expect(r?.box.dy).toBe(450);
    expect(r?.box.dx).toBeLessThan(r!.box.dy);
    expect(r!.box.z + r!.box.dz).toBe(2218);
    expect([pulloutLength(300), pulloutLength(700), pulloutLength(560)]).toEqual([null, 550, 450]);
  });

  it(`${P} příklad 3: výpis kování – pevná tyč (délka, 2 držáky) a výsuvná tyč zvlášť`, () => {
    const { f, id, c } = wardrobe();
    f.run('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ kind: 'fixed', floor: 1000 }, { kind: 'fixed', floor: 2000 }, { kind: 'pullout' }],
    });
    const rows = cabinetFittings(c(), f.model).filter((r) => r.kind === 'rail' || r.kind === 'railPullout');
    expect(rows).toEqual([
      { name: 'Šatní tyč ovál 30 × 15, délka 996 mm (2 držáky)', kind: 'rail', length: 996, count: 2 },
      { name: 'Výsuvná šatní tyč, délka 450 mm', kind: 'railPullout', length: 450, count: 1 },
    ]);
  });

  it(`${P}: tyč mimo přihrádku příkaz odmítne; rail: true / false jako zkratka`, () => {
    const { f, id, c } = wardrobe();
    const r = f.editor.execute('cabinet.setRails', {
      cabinetId: id,
      path: [],
      rails: [{ kind: 'fixed', floor: 2500 }],
    });
    expect(!r.ok && r.error.message).toContain('mimo přihrádku');
    f.run('cabinet.setSpace', { cabinetId: id, path: [], rail: true });
    expect(cabinetRails(c())).toHaveLength(1);
    f.run('cabinet.setSpace', { cabinetId: id, path: [], rail: false });
    expect(cabinetRails(c())).toHaveLength(0);
  });
});
