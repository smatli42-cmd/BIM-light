// Kaslík na trám v lomu rovného podhledu a šikminy a výřez střechy zdola (navrh-rovny-podhled.md, případ A).
import { describe, expect, it } from 'vitest';
import { solvedCeiling } from '../ceiling/solve.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { roofCoveringAreas } from '../roof-edge/covering-area.ts';
import { roofSolids } from '../roof/solids.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { ceilingMeasures } from '../slab-roof/solids.ts';
import type { Slab } from '../slab/types.ts';
import { exactCutRows } from '../section/content.ts';
import { drawSection } from '../section/index.ts';
import { solvedBoxes } from './solve.ts';

const scene = () => {
  const newId = sequentialIds();
  const e = new Editor(buildSample(BEAM_BOX_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${JSON.stringify(r)}`);
    return r;
  };
  return { e, run };
};
const fold = (m: Model) => {
  const s = solvedBoxes(m)[0];
  const span = s?.spans[0];
  if (!s || !span) throw new Error('kaslík v lomu nejde spočítat');
  return { s, span };
};
const sectionOf = (m: Model, name: string) => {
  const s = Object.values(m.sections).find((x) => x.name === name);
  if (!s) throw new Error(`řez ${name} není`);
  return s;
};
/** Místo na ose napříč domem (od okapu) z polohy v řezu. */
const FROM = 1500;
const lines = (m: Model, name: string, role: string) =>
  drawSection(m, sectionOf(m, name).id).primitives.flatMap((p: Primitive) =>
    p.kind === 'line' && p.source.role === role ? [p.points] : [],
  );

describe('navrh-rovny-podhled 1 / kaslík v lomu podhledu a šikminy', () => {
  it('dno 2 825 naváže na střechu 22° o 433 mm za průsečíkem rovného stropu, čelo je jen jedno', () => {
    const { s, span } = fold(scene().e.model);
    expect(s.bottom).toBeCloseTo(2825, 3);
    expect(span.left).toMatchObject({ join: 'flat', face: true, top: 3000 });
    expect(span.right).toMatchObject({ join: 'slope', face: false });
    const { x, from } = { x: span.right.x, from: span.left.from ?? 0 };
    expect(x - from).toBeCloseTo(175 / Math.tan((22 * Math.PI) / 180), 1);
    expect(Math.round(x - from)).toBe(433);
  });

  it('trám o 20 mm níž: dno klesne o 20 mm a začátek šikminy se posune o 50 mm', () => {
    const { e, run } = scene();
    const before = fold(e.model);
    const beamId = before.s.box.host.kind === 'beams' ? before.s.box.host.beamIds[0] : '';
    run('beam.move', { beamIds: [beamId], vector: { x: 0, y: 0, z: -20 } });
    const after = fold(e.model);
    expect(after.s.bottom - before.s.bottom).toBeCloseTo(-20, 3);
    expect(after.span.right.x - before.span.right.x).toBeCloseTo(20 / Math.tan((22 * Math.PI) / 180), 1);
  });

  it('jeden kaslík vede přes příčku: úseky na sebe navazují a mají stejné strany', () => {
    const { s } = fold(scene().e.model);
    expect(s.spans.at(0)?.s0).toBeCloseTo(150, 1);
    expect(s.spans.at(-1)?.s1).toBeCloseTo(10150, 1);
    for (const p of s.spans) expect(p.left.top).toBe(3000);
    // Trám je uložený ve štítech, kaslík končí na jejich líci bez čela.
    expect(s.caps).toEqual({ start: false, end: false });
  });
});

describe('navrh-rovny-podhled 1 / rovný strop se ke kaslíku protáhne', () => {
  it('i strop, do kterého žádný jiný kaslík nezasahuje: plocha podhledu naroste o pruh k čelu', () => {
    const { e, run } = scene();
    const slab = Object.values(e.model.elements).find((x): x is Slab => x.category === 'slab')!;
    const area = (m: Model) => ceilingMeasures(m, slab)!.area;
    const own = area(e.model);
    const { span } = fold(e.model);
    run('beamBox.delete', { beamBoxIds: Object.keys(e.model.beamBoxes) });
    expect(own - area(e.model)).toBeCloseTo(4850 * (span.left.x - (span.left.from ?? 0)), -2);
  });
});

describe('navrh-rovny-podhled 3 / řez kaslíkem v lomu', () => {
  it('sádrokarton stropu, kaslíku a střechy má jeden společný obrys', () => {
    const outlines = lines(scene().e.model, 'Řez kaslíky', 'obrys').filter((l) => l.length > 6);
    const has = (y: number, z: number) => (l: readonly { x: number; y: number }[]) =>
      l.some((p) => Math.abs(p.x - FROM - y) < 1.5 && Math.abs(p.y - z) < 1.5);
    const own = outlines.filter(has(1249, 3000));
    expect(own).toHaveLength(1);
    // Hrana dna, lom na šikmině a čela druhého kaslíku na téže čáře.
    for (const [y, z] of [
      [1249, 2825],
      [1067, 2825],
      [3846, 3000],
      [3846, 2826],
      [4154, 2826],
    ] as const)
      expect(own[0]).toSatisfy(has(y, z));
  });

  it('nad trámem v lomu ani mezi trámem a šikminou sádrokarton není', () => {
    const m = scene().e.model;
    const board = solvedBoxes(m)[0]?.layers[0]?.materialId;
    const pieces = exactCutRows(m, sectionOf(m, 'Řez kaslíky')).flatMap((r) => r.pieces);
    const own = pieces.filter((p) => p.materialId === board);
    expect(own.length).toBeGreaterThan(3);
    const above = own.filter(
      (p) => p.u1 > FROM + 1075 && p.u0 < FROM + 1225 && p.bottom > 2826 && p.u1 < FROM + 1500,
    );
    expect(above).toEqual([]);
  });

  it('parozábrana je souvislá: na sebe navazující kusy od stropu přes čelo, dno až na šikminu', () => {
    const m = scene().e.model;
    const foil = solvedBoxes(m)[0]?.layers.at(-1)?.materialId;
    const own = exactCutRows(m, sectionOf(m, 'Řez kaslíky'))
      .flatMap((r) => r.pieces)
      .filter((p) => p.materialId === foil && p.u1 > FROM + 300 && p.u0 < FROM + 2500)
      .sort((a, b) => a.u0 - b.u0);
    expect(own.length).toBeGreaterThan(2);
    let reach = own[0]?.u1 ?? 0;
    for (const p of own.slice(1)) {
      expect(p.u0 - reach).toBeLessThan(0.5);
      reach = Math.max(reach, p.u1);
    }
    expect(reach).toBeGreaterThan(FROM + 2500);
  });

  it('konec kaslíku přesně v líci příčky: ve vatě není silná čára', () => {
    const m = scene().e.model;
    // Druhý kaslík opravdu končí na líci příčky (osa y 4 000, líc x 5 000 = 6 500 v řezu).
    const ends = solvedBoxes(m)[1]!.spans.flatMap((p) => [p.s0, p.s1]);
    const { frame } = solvedBoxes(m)[1]!.hull;
    expect(Math.min(...ends.map((s) => frame.o.x + frame.t.x * s))).toBeCloseTo(6500 - 1500, 0);
    expect(lines(m, 'Řez podél kaslíku', 'obrys').length).toBeGreaterThan(0);
    const outlines = lines(scene().e.model, 'Řez podél kaslíku', 'obrys');
    // Líc příčky je v řezu na 6 500; mezi stropem 3 000 a jeho vrškem 3 214 na něm obrys být nemá.
    const thick = outlines.flatMap((l) =>
      l.slice(1).filter((q, i) => {
        const p = l[i] as { x: number; y: number };
        const mid = (p.y + q.y) / 2;
        return Math.abs(p.x - 6500) < 1 && Math.abs(q.x - 6500) < 1 && mid > 3095 && mid < 3210;
      }),
    );
    expect(thick).toEqual([]);
  });
});

describe('navrh-rovny-podhled 4 / střecha se vyřízne jen zdola', () => {
  it('krytina a vrstvy nad krokvemi zůstanou stejné, zmizí jen obložení a izolace pod rovným stropem', () => {
    const { e, run } = scene();
    const roof = allRoofs(e.model)[0]!;
    const area = roofCoveringAreas(e.model, roof);
    const upper = (m: Model) => roofSolids(m, roof).filter((s) => s.layer > 2);
    const own = upper(e.model);
    const clad = roofSolids(e.model, roof).length;
    run('beamBox.delete', { beamBoxIds: Object.keys(e.model.beamBoxes) });
    expect(upper(e.model)).toEqual(own);
    expect(roofCoveringAreas(e.model, roof)).toEqual(area);
    expect(roofSolids(e.model, roof).length).toBeLessThan(clad);
  });

  it('příčka připojená ke střeše skončí pod kaslíkem u jeho dna, vedle něj sahá k rovnému stropu', () => {
    const m = scene().e.model;
    const walls = exactCutRows(m, sectionOf(m, 'Řez podél lomu')).filter((r) => r.category === 'wall');
    const tops = walls.filter((r) => r.u0 > 6340 && r.u1 < 6510).map((r) => r.top);
    expect(Math.max(...tops)).toBeCloseTo(2825, 0);
  });
});

describe('navrh-rovny-podhled / rovný podhled na roštu v podkroví', () => {
  it('protáhne se ke kaslíku a šikmina začne až za ním', () => {
    const { e, run } = scene();
    const slabIds = Object.values(e.model.elements).filter((x) => x.category === 'slab');
    run('selection.delete', { slabIds: slabIds.map((x) => x.id) });
    const room = Object.values(e.model.rooms)[0]!;
    const r = run('ceiling.create', { roomId: room.id, clearHeight: 3000, attic: 'collar' });
    const id = r.created[0] ?? '';
    const now = solvedCeiling(e.model, id)!;
    const box = solvedBoxes(e.model)[0]!;
    const face = box.spans[0]!.left;
    expect(face).toMatchObject({ join: 'flat', face: true, top: 3000 });
    const ys = now.regions.flatMap((x) => x.polygons.flatMap((p) => p.outer.map((q) => q.y)));
    expect(Math.min(...ys)).toBeCloseTo(1150 - face.x, 0);
    const low = now.slopes.flatMap((x) => x.polygons.flatMap((p) => p.outer.map((q) => q.y)));
    const start = 1150 - box.spans[0]!.right.x;
    expect(low.filter((y) => y > start + 1 && y < 1150 - face.x - 1)).toEqual([]);
    expect(low.some((y) => Math.abs(y - start) < 1)).toBe(true);
  });
});
