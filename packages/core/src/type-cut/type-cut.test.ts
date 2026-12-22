import { describe, expect, it } from 'vitest';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import {
  flatRoofEdgeCut,
  layerStackCut,
  roofEaveCut,
  roofVergeCut,
  wallTypeCut,
  wallTypePlan,
  type TypeCutPart,
} from './index.ts';

const newId = sequentialIds(1);
const editor = () => new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });

const box = (shapes: readonly PlanePolygon[]) => {
  const pts = shapes.flatMap((s) => s.outer);
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const ofLayer = (own: readonly TypeCutPart[], i: number) =>
  box(own.filter((p) => p.layer === i && !p.part).flatMap((p) => [...p.shapes]));

describe('maketa editoru typů ostatních prvků 2.1–2.3: řez typem ze stejných generátorů jako výkres', () => {
  it('stěna: vnější líc vlevo, vrstvy v pořadí dat zprava, prodloužení nahoře přesahuje', () => {
    const e = editor();
    const t = Object.values(e.model.wallTypes).find((x) => x.name === 'Obvodová zateplená 465')!;
    const cut = wallTypeCut(e.model, t, 0, 800);
    const layers = t.bands[0]!.layers;
    expect(ofLayer(cut.own, 0).x1).toBeCloseTo(465);
    expect(ofLayer(cut.own, layers.length - 1).x0).toBeCloseTo(0);
    layers.forEach((l, i) => {
      const b = ofLayer(cut.own, i);
      expect(b.x1 - b.x0).toBeCloseTo(l.thickness);
      expect([b.y0, b.y1]).toEqual([0, 800]);
    });
    e.execute('wallType.updateLayer', { typeId: t.id, layerIndex: layers.length - 1, extendTop: 200 });
    const up = wallTypeCut(e.model, e.model.wallTypes[t.id]!, 0, 800);
    expect(ofLayer(up.own, layers.length - 1).y1).toBeCloseTo(1000);
  });

  it('půdorys: volný konec, otvor přeruší všechny vrstvy, referenční čára podle volby', () => {
    const e = editor();
    const t = Object.values(e.model.wallTypes).find((x) => x.name === 'Obvodová zateplená 465')!;
    const plan = wallTypePlan(e.model, t, { band: 0, length: 1500, opening: [700, 1200], ref: 'opp-face' });
    expect(plan.ref).toBe(465);
    // Povrch přetažený přes volný konec a do otvoru stejně jako ve výkresu.
    expect(box(plan.own[0]!.shapes)).toMatchObject({ x0: 0, x1: 1500, y0: 0 });
    const core = plan.own[1]!;
    expect(core.shapes).toHaveLength(2);
    expect(box(core.shapes).x0).toBe(15);
    expect(box(plan.own.at(-1)!.shapes).y1).toBeCloseTo(465);
  });

  it('deska: vrstvy odspodu, délka podle pohledu', () => {
    const e = editor();
    const t = Object.values(e.model.slabTypes).find((x) => x.name === 'Podlaha anhydrit 150')!;
    const layers = e.model.compositions[t.compositionId]!.layers;
    const cut = layerStackCut(e.model, t.compositionId, 900);
    let y = 0;
    layers.forEach((l, i) => {
      expect(ofLayer(cut.own, i)).toMatchObject({ x0: 0, x1: 900, y0: y });
      y += l.thickness;
    });
    expect(ofLayer(cut.own, layers.length - 1).y1).toBe(150);
  });

  it('plochá střecha: spád od vpusti k atice, vytažení hydroizolace podle typu, atika kolem', () => {
    const e = editor();
    const [id = ''] = e.execute('slabType.create', { template: 'flat-warm-tapered' }).ok
      ? Object.values(e.model.slabTypes)
          .filter((t) => t.slabFunction === 'roof')
          .map((t) => t.id)
      : [];
    const cut = flatRoofEdgeCut(e.model, e.model.slabTypes[id]!);
    expect(cut.surface[1] - cut.surface[0]).toBeCloseTo(120, 0);
    const up = (c: typeof cut) => box(c.own.filter((p) => p.part === 'upturn').flatMap((p) => [...p.shapes]));
    expect(up(cut).y1 - cut.surface[1]).toBeCloseTo(150, 0);
    expect(cut.env.length).toBeGreaterThan(2);
    e.execute('slabType.update', { typeId: id, upturn: 250 });
    expect(up(flatRoofEdgeCut(e.model, e.model.slabTypes[id]!)).y1 - cut.surface[1]).toBeCloseTo(250, 0);
  });

  it('střecha: okap má krokev v přesahu, podbití, čelní prkno a žlab; štít krajní krokev', () => {
    const e = editor();
    const t = Object.values(e.model.roofTypes)[0]!;
    const wood = Object.values(e.model.materials).find((m) => m.name === 'Dřevo')!.id;
    e.execute('roofType.setOverhang', {
      typeId: t.id,
      eave: { materialId: wood, thickness: 20, placement: 'horizontal' },
      gable: { materialId: wood, thickness: 20, placement: 'parallel' },
      rafterWidth: 100,
    });
    e.execute('roofType.setEdgeProfiles', {
      typeId: t.id,
      fascia: { materialId: wood, thickness: 24, height: 200, edges: 'eave' },
      gutter: { materialId: wood, shape: 'half', size: 125 },
    });
    const type = e.model.roofTypes[t.id]!;
    const parts = (own: readonly TypeCutPart[], part: string) =>
      box(own.filter((p) => p.part === part).flatMap((p) => [...p.shapes]));
    const eave = roofEaveCut(e.model, type, 700, 600);
    expect(parts(eave.own, 'rafter')).toMatchObject({ x0: -600 });
    expect(parts(eave.own, 'rafter').x1).toBeCloseTo(0);
    expect(parts(eave.own, 'soffit').x0).toBeCloseTo(-600);
    expect(parts(eave.own, 'fascia').x0).toBeCloseTo(-624);
    expect(parts(eave.own, 'gutter').x0).toBeCloseTo(-749);
    expect(eave.env.length).toBeGreaterThan(1);
    const verge = roofVergeCut(e.model, type, 900, 600);
    const r = parts(verge.own, 'rafter');
    expect(r.x0).toBeCloseTo(-400);
    expect(r.x1 - r.x0).toBeCloseTo(100);
    expect(r.y0).toBeCloseTo(0);
  });
});
