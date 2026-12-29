// Pohled na strop (návrh podhledů, kap. 5 a pokyn uživatele 27. 12. 2026): druh pohledu `ceiling`, co ukazuje a jak se zakládá.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawView, isSelectable } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';
import type { Wall } from '../wall/types.ts';
import { ceilingsOver } from './pick.ts';
import { island, living } from './testing.ts';

const P = 'navrh-podhledy pohled na strop';
const stropy = (m: Model): View[] => Object.values(m.views).filter((v) => v.kind === 'ceiling');
const strop = (m: Model): View => stropy(m)[0] as View;
const drawn = (m: Model, role: string): Primitive[] =>
  drawView(m, strop(m).id).primitives.filter((p) => p.source.role === role);
const texts = (m: Model) => drawn(m, 'výška podhledu').flatMap((p) => (p.kind === 'text' ? [p.text] : []));

describe(P, () => {
  it(`${P}: založí se sám s prvním podhledem na podlaží, druhý podhled žádný nepřidá a Zpět ho zruší`, () => {
    const t = living();
    expect(stropy(t.f.model)).toMatchObject([{ name: 'Podhledy 1.NP', kind: 'ceiling', saved: true }]);
    t.f.run('ceiling.delete', { ceilingIds: [t.ceilingId] });
    t.add({ clearHeight: 2600 });
    expect(stropy(t.f.model)).toHaveLength(1);
  });

  it(`${P}: plochy jsou tím tmavší, čím je úroveň níž`, () => {
    const t = living();
    const areas = drawn(t.f.model, 'plocha podhledu').flatMap((p) => (p.kind === 'fill' ? [p.color] : []));
    // Základní 2 650, pás 2 500 a dvě úrovně 2 400 mají tři tóny.
    expect(new Set(areas).size).toBe(3);
    const light = (c: string) => parseInt(c.slice(1, 3), 16);
    expect(areas.map(light)[0]).toBe(Math.max(...areas.map(light)));
  });

  it(`${P}: čelo je plnou čarou, rub kaslíku čárkovaně a LED barevně; v půdorysu je čelo dál čárkovaně`, () => {
    const t = island();
    const types = (role: string) =>
      new Set(drawn(t.f.model, role).map((p) => p.kind === 'line' && p.stroke.lineType));
    expect([...types('okraj podhledu')]).toEqual(['solid']);
    expect([...types('rub kaslíku podhledu')]).toEqual(['dashed']);
    expect(drawn(t.f.model, 'LED pásek podhledu')).not.toHaveLength(0);
    const plan = Object.values(t.f.model.views).find((v) => !v.kind) as View;
    const edge = drawView(t.f.model, plan.id).primitives.find((p) => p.source.role === 'okraj podhledu');
    expect(edge?.kind === 'line' && edge.stroke.lineType).toBe('dashed');
  });

  it(`${P}: každá úroveň má rámeček s výškou uvnitř své plochy, víc skladeb přidá značku`, () => {
    const t = living();
    expect(texts(t.f.model).sort()).toEqual(['+2,400', '+2,400', '+2,500', '+2,650']);
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId: t.drop, typeId: 'po2' });
    expect(
      texts(t.f.model)
        .filter((x) => x.startsWith('PO'))
        .sort(),
    ).toEqual(['PO1', 'PO1', 'PO1', 'PO2']);
    for (const p of drawn(t.f.model, 'výška podhledu'))
      if (p.kind === 'text') expect(ceilingsOver(t.f.model, strop(t.f.model), p.at)).toEqual([t.ceilingId]);
  });

  it(`${P}: záclonový kaslík má kolejnici a záclonu, kazety mají rastr`, () => {
    const t = living();
    expect(drawn(t.f.model, 'kolejnice záclony')).toHaveLength(1);
    expect(drawn(t.f.model, 'záclona v kaslíku')).toHaveLength(2);
    expect(drawn(t.f.model, 'rastr podhledu')).toHaveLength(0);
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId: t.drop, typeId: 'po5' });
    // Sníženina 3 600 × 1 500: svislé spáry po 600 (5) a vodorovné s krajem nejmíně 300 (2).
    expect(drawn(t.f.model, 'rastr podhledu')).toHaveLength(7);
  });

  it(`${P}: předstěna nižší než podhled není proříznutá, má jen obrys; do stropu a v půdorysu proříznutá je`, () => {
    const t = living();
    const { storeyId } = strop(t.f.model);
    const typeId = (t.f.model.elements[t.walls[0] ?? ''] as Wall).typeId;
    const [id = ''] = t.f.run('wall.create', {
      ...{
        storeyId,
        typeId,
        path: { kind: 'line', start: vec(2500, 2500), end: vec(4000, 2500) },
      },
    });
    const height = (mm: number) =>
      t.f.run('wall.setHeight', {
        wallIds: [id],
        height: { baseOffset: 0, top: { kind: 'height', value: mm } },
      });
    height(1200);
    const roles = (view: View) =>
      new Set(
        drawView(t.f.model, view.id)
          .primitives.filter((p) => p.source.elementId === id)
          .map((p) => p.source.role),
      );
    expect([...roles(strop(t.f.model))]).toEqual(['stěna pod řezem']);
    const plan = Object.values(t.f.model.views).find((v) => !v.kind) as View;
    expect(roles(plan)).not.toContain('stěna pod řezem');
    height(2700);
    expect(roles(strop(t.f.model))).not.toContain('stěna pod řezem');
  });

  it(`${P}: má orientaci půdorysu, ukazuje stěny a ne podlahu, desku ani místnost`, () => {
    const t = living();
    const m = t.f.model;
    const here = (id: string | undefined) => isSelectable(m, strop(m), id ?? '');
    expect([here(t.ceilingId), here(t.walls[0]), here(t.slabId), here(t.roomId)]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    const ids = new Set(drawView(m, strop(m).id).primitives.map((p) => p.source.elementId));
    expect([ids.has(t.walls[0]), ids.has(t.slabId), ids.has(t.roomId)]).toEqual([true, false, false]);
  });

  it(`${P}: jde založit i příkazem view.create`, () => {
    const t = living();
    const styleId = Object.keys(t.f.model.display.styles)[0];
    t.f.run('view.create', { storeyId: t.f.storeyId, styleId, kind: 'ceiling' });
    expect(stropy(t.f.model).map((v) => v.name)).toEqual(['Podhledy 1.NP', 'Podhledy 1.NP (2)']);
  });
});
