// Kaslík v klesající šikmině: k čelu dojde rovný strop, nebo šikmina a kaslík z ní vystoupí jen jako schod
// (zkouška podkroví 31. 12. 2026). Čísla jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { insidePolys } from '../ceiling/segments.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { atticRoom } from '../ceiling/testing-attic.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { intersectPolys, polygonsArea } from '../covering/polygon.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofSolids } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { ceilingMeasures } from '../slab-roof/solids.ts';
import type { Slab } from '../slab/types.ts';
import { buildBody } from '../section/draw.ts';
import { roofUnderside } from '../wall-roof/underside.ts';
import { boxMeasure } from './quantities.ts';
import { boxBodies } from './bodies.ts';
import { boxOutlines } from './outline.ts';
import { solvedBox, solvedBoxes } from './solve.ts';

const P = 'zkouška podkroví 31. 12. / šikmina až k čelu';
const TAN = Math.tan((22 * Math.PI) / 180);
/** Posun čáry řezu před okapem a místo, kde šikmina protne rovný strop 3 000. */
const FROM = 1500;
const FOLD = 1500;

function scene() {
  const newId = sequentialIds();
  const e = new Editor(buildSample(BEAM_BOX_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r;
  };
  const [first] = solvedBoxes(e.model);
  const id = first?.box.id ?? '';
  const box = () => solvedBoxes(e.model).find((s) => s.box.id === id)!;
  return { e, run, id, box };
}
const pieces = (m: Model) =>
  buildBody(
    m,
    Object.values(m.sections).find((s) => s.name === 'Řez kaslíky')!,
    false,
  ).cut.flatMap((x) => x.pieces);
const slabOf = (m: Model) => Object.values(m.elements).find((x): x is Slab => x.category === 'slab')!;
const roofOf = (m: Model) => Object.values(m.elements).find((x): x is Roof => x.category === 'roof')!;

describe(P, () => {
  it('výchozí je rovný strop; volba na boku nechá šikminu dojít k čelu a z kaslíku je schod', () => {
    const { run, id, box } = scene();
    expect(box().spans[0]?.left).toMatchObject({ join: 'flat', top: 3000 });
    run('beamBox.update', { beamBoxIds: [id], upToLeft: 'slope' });
    const { left, right } = box().spans[0]!;
    expect(left).toMatchObject({ join: 'slope', face: true, from: null });
    // Ručně: bok je 150/2 + 10 + 14 = 99 mm od osy trámu, tedy 1 249 mm od okapu.
    expect(left.top).toBeCloseTo(3000 - (FOLD - 1249) * TAN, 0);
    expect(left.top - box().bottom).toBeCloseTo(73.6, 0);
    expect(right).toMatchObject({ join: 'slope', face: false });
    run('beamBox.update', { beamBoxIds: [id], upToLeft: 'ceiling' });
    expect(box().box.upTo).toBeUndefined();
    expect(box().spans[0]?.left).toMatchObject({ join: 'flat', top: 3000 });
  });

  it('na boku, kde šikmina od kaslíku klesá nebo je rovný strop, volba nic nezmění', () => {
    const { e, run, id, box } = scene();
    const was = JSON.stringify(box().spans);
    run('beamBox.update', { beamBoxIds: [id], upToRight: 'slope' });
    expect(JSON.stringify(box().spans)).toBe(was);
    const flat = Object.keys(e.model.beamBoxes).find((x) => x !== id)!;
    const spans = () => JSON.stringify(solvedBoxes(e.model).find((s) => s.box.id === flat)?.spans);
    const before = spans();
    run('beamBox.update', { beamBoxIds: [flat], upToLeft: 'slope', upToRight: 'slope' });
    expect(spans()).toBe(before);
  });

  it('kde by schod nevznikl (dno výš než šikmina, šikmina klesá), volba není a k čelu dojde rovný strop', () => {
    const { run, id, box } = scene();
    const choice = () => box().spans.map((p) => [p.left.choice ?? false, p.right.choice ?? false]);
    expect(choice()).toContainEqual([true, false]);
    run('beamBox.update', { beamBoxIds: [id], faceRight: 'yes' });
    expect(choice().every(([, right]) => !right)).toBe(true);
    // Šikmina je u hrany kaslíku ve výšce 2 899.
    run('beamBox.update', { beamBoxIds: [id], faceRight: 'auto', bottom: 2950, upToLeft: 'slope' });
    expect(box().spans[0]?.left).toMatchObject({ join: 'flat', top: 3000 });
    expect(choice().flat()).not.toContain(true);
  });

  it('v řezu se vrstvy kaslíku, šikminy a stropu nekryjí a mezi nimi není díra', () => {
    const { e, run, id } = scene();
    run('beamBox.update', { beamBoxIds: [id], upToLeft: 'slope' });
    const own = pieces(e.model);
    // Okno kolem schodu, celé pod krytinou a nad viditelným lícem; trám obložení nevyřezává.
    const layers = [...new Set(solvedBoxes(e.model)[0]!.layers.map((l) => l.materialId))];
    for (const materialId of layers) {
      const list = own.filter((p) => p.materialId === materialId);
      const sum = list.reduce((a, p) => a + polygonsArea(p.shapes), 0);
      const pairs = list.flatMap((p, i) =>
        list.slice(i + 1).map((q) => polygonsArea(intersectPolys(p.shapes, q.shapes))),
      );
      expect(sum).toBeGreaterThan(0);
      expect(Math.max(...pairs)).toBeLessThan(2);
    }
    const at = (y: number, z: number) => own.some((p) => insidePolys({ x: FROM + y, y: z }, p.shapes));
    const slope = (y: number) => 3000 - (FOLD - y) * TAN;
    const holes: string[] = [];
    for (let y = 1000; y < 1600; y += 7.3)
      for (let d = 1; d < 45; d += 3.1) {
        // Nad lícem: dno 2 825 do hrany kaslíku, dál šikmina a za lomem rovný strop.
        const face = y < 1249 ? Math.min(2825, slope(y)) : Math.min(slope(y), 3000);
        const z = (y < 1249 ? Math.max(face, Math.min(2825, slope(y))) : face) + d;
        if (y > 1247 && y < 1251) continue;
        if (!at(y, z)) holes.push(`${Math.round(y)} ${Math.round(z)}`);
      }
    expect(holes).toEqual([]);
  });

  it('strop se neprotahuje, plocha čela ve výkazu je jen schod a spodní líc střechy vedle kaslíku je původní', () => {
    const { e, run, id, box } = scene();
    const face = (m: Model) => boxMeasure(solvedBoxes(m).find((s) => s.box.id === id)!).area;
    const long = box().spans.reduce((a, p) => a + p.s1 - p.s0, 0);
    const [area0, long0] = [face(e.model), ceilingMeasures(e.model, slabOf(e.model))!.area];
    run('beamBox.update', { beamBoxIds: [id], upToLeft: 'slope' });
    expect(area0 - face(e.model)).toBeCloseTo(long * (3000 - box().spans[0]!.left.top), -2);
    expect(ceilingMeasures(e.model, slabOf(e.model))!.area).toBeLessThan(long0 - 4850 * 240);
    const bare = { ...e.model, beamBoxes: {} };
    const under = (m: Model, y: number) =>
      roofUnderside(m, roofOf(m)).filter(
        (f) => f.polygon.some((p) => p.y < y) && f.polygon.some((p) => p.y > y),
      );
    const slopes = (m: Model) => under(m, 1300).map((f) => [f.a, f.b, f.c].map((v) => Math.round(v * 1e6)));
    expect([...new Set(slopes(e.model).map(String))]).toEqual([...new Set(slopes(bare).map(String))]);
    // Šikmina pokračuje až k čelu i ve 3D: její obložení nad bokem kaslíku nechybí.
    const clad = roofSolids(e.model, roofOf(e.model)).filter((s) => s.layer === 0);
    expect(clad.some((s) => s.bottom.some((p) => Math.abs(p.y - 1249) < 1))).toBe(true);
  });

  it('zrcadlený kaslík má volbu na druhém boku', () => {
    const { e, run, id, box } = scene();
    run('beamBox.update', { beamBoxIds: [id], upToLeft: 'slope' });
    const { host } = box().box;
    const beamIds = host.kind === 'beams' ? host.beamIds : [];
    run('selection.transform', { beamIds, mirror: { a: { x: 0, y: 4000 }, b: { x: 10000, y: 4000 } } });
    expect(e.model.beamBoxes[id]?.upTo).toEqual({ right: 'slope' });
    expect(box().spans.some((p) => p.right.join === 'slope' && p.right.face)).toBe(true);
  });

  it('konec kaslíku v místnosti zavře čelo jen pod šikminu, izolace nad ním zůstane', () => {
    const { e, run, id } = scene();
    run('beamBox.update', { beamBoxIds: [id], upToLeft: 'slope', endOffset: 1500 });
    const roof = roofOf(e.model);
    const s = solvedBoxes(e.model).find((x) => x.box.id === id)!;
    expect(s.caps.end).toBe(true);
    const points = boxBodies(e.model, s).flatMap((x) => x.mesh.points);
    // Nic z kaslíku nesahá nad obložení šikminy: 14 mm kolmo k ní.
    const high = points.map(({ y, z }) => z - (3000 - (FOLD - y) * TAN) - 14 / Math.cos(Math.atan(TAN)));
    expect(Math.max(...high)).toBeLessThan(0.5);
    const core = (m: Model) =>
      roofSolids(m, roof)
        .filter((x) => x.layer === 2)
        .reduce((a, x) => a + polygonsArea([{ outer: x.top, holes: [] }]), 0);
    expect(core(e.model)).toBeCloseTo(core({ ...e.model, beamBoxes: {} }), -1);
  });
});

describe(`${P} / podhled na roštu v podkroví`, () => {
  it('šikmina podhledu dojde k čelu a pod kaslíkem její desky nejsou', () => {
    const t = atticRoom();
    const [ceilingId = ''] = t.f.run('ceiling.create', {
      roomId: t.roomId,
      clearHeight: 2500,
      attic: 'collar',
    });
    const [typeId = ''] = t.f.run('beamType.create', { name: 'V šikmině', width: 100, height: 160 });
    const at = (y: number) => ({ x: 1500, y, z: 2050 });
    const [beamId = ''] = t.f.run('beam.create', {
      ...{ storeyId: t.f.storeyId, role: 'beam', typeId, vAlign: 'bottom', start: at(0), end: at(6000) },
    });
    const [id = ''] = t.f.run('beamBox.create', { beamIds: [beamId] });
    const spans = () => solvedBox(t.f.model, id)?.spans ?? [];
    const key = spans().some((p) => p.right.choice) ? 'right' : 'left';
    expect(spans()[0]?.[key]).toMatchObject({ join: 'flat', face: true });
    t.f.run('beamBox.update', { beamBoxIds: [id], [key === 'right' ? 'upToRight' : 'upToLeft']: 'slope' });
    expect(spans()[0]?.[key]).toMatchObject({ join: 'slope', face: true, from: null });
    const box = boxOutlines(solvedBox(t.f.model, id)!).map((outer) => ({ outer, holes: [] }));
    const slopes = solvedCeiling(t.f.model, ceilingId)!.slopes.flatMap((x) => x.polygons);
    expect(polygonsArea(intersectPolys(slopes, box))).toBeLessThan(1);
    const bare = solvedCeiling({ ...t.f.model, beamBoxes: {} }, ceilingId)!.slopes.flatMap((x) => x.polygons);
    expect(polygonsArea(bare) - polygonsArea(slopes)).toBeCloseTo(
      polygonsArea(intersectPolys(bare, box)),
      -2,
    );
  });

  it('trám v hřebeni: šikminy bez rovného stropu nemají desky pod kaslíkem', () => {
    const t = atticRoom();
    const [ceilingId = ''] = t.f.run('ceiling.create', { roomId: t.roomId, attic: 'rafters' });
    const [typeId = ''] = t.f.run('beamType.create', { name: 'Vaznice', width: 160, height: 200 });
    const at = (y: number) => ({ x: 2600, y, z: 2650 });
    const [beamId = ''] = t.f.run('beam.create', {
      ...{ storeyId: t.f.storeyId, role: 'beam', typeId, vAlign: 'bottom', start: at(0), end: at(6000) },
    });
    const [id = ''] = t.f.run('beamBox.create', { beamIds: [beamId] });
    const box = boxOutlines(solvedBox(t.f.model, id)!).map((outer) => ({ outer, holes: [] }));
    const slopes = solvedCeiling(t.f.model, ceilingId)!.slopes.flatMap((x) => x.polygons);
    expect(polygonsArea(box)).toBeGreaterThan(0);
    expect(polygonsArea(slopes)).toBeGreaterThan(0);
    expect(polygonsArea(intersectPolys(slopes, box))).toBeLessThan(1);
  });
});
