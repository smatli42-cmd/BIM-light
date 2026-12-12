import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { flatRoofType } from './recipe.ts';

const N = 'STAV-plocha-strecha P1 5';

/** Střecha na vlastním podlaží „Střecha“ (půdorys střechy = pohled shora). */
function roofPlan(points = [vec(3000, 4000), vec(9000, 4000)]) {
  const f = fixture();
  const typeId = flatRoofType(f);
  const [storeyId] = f.run('storey.create', { name: 'Střecha', elevation: 3300, height: 1000 });
  const [slabId] = f.run('slab.create', {
    storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    topOffset: 0,
  });
  f.run('drain.place', { slabId, points });
  const viewId = Object.values(f.model.views).find((v) => v.storeyId === storeyId)!.id;
  return { f, viewId, slabId: slabId! };
}
const roles = (ps: readonly Primitive[], role: string) => ps.filter((p) => p.source.role === role);

describe(`${N}: půdorys ploché střechy`, () => {
  it(`${N}: šipky „2 %“ v každé ploše, hřbet a úžlabí čárkovaně, vpusti kroužkem`, () => {
    const { f, viewId } = roofPlan();
    const ps = drawView(f.model, viewId).primitives;
    const texts = roles(ps, 'šipka spádu').filter((p) => p.kind === 'text');
    expect(texts.length).toBeGreaterThanOrEqual(8);
    expect(texts.every((t) => t.kind === 'text' && t.text === '2 %')).toBe(true);
    const ridges = roles(ps, 'hřbet spádu');
    expect(ridges).toHaveLength(1);
    const valleys = roles(ps, 'úžlabí');
    expect(valleys.length).toBeGreaterThanOrEqual(4);
    for (const l of [...ridges, ...valleys]) expect(l.kind === 'line' && l.stroke.lineType).toBe('dashed');
    // Dvě vpusti: kroužek + dvě čárky křížku.
    expect(roles(ps, 'vpusť')).toHaveLength(6);
  });

  it(`${N}: styl položky vypne (šipky, hranice i vpusti zmizí, obrys desky zůstane)`, () => {
    const { f, viewId } = roofPlan();
    const off = { visible: false };
    f.run('display.setItems', {
      viewId,
      items: { 'slab.drainageLines': off, 'slab.drainageArrows': off, 'slab.drains': off },
    });
    const ps = drawView(f.model, viewId).primitives;
    for (const r of ['šipka spádu', 'hřbet spádu', 'úžlabí', 'vpusť']) expect(roles(ps, r)).toHaveLength(0);
    expect(ps.some((p) => p.source.role === 'deska pod řezem')).toBe(true);
  });

  it('STAV-plocha-strecha P1 6: výšková kóta v rohu střechy ukáže výšku povrchu v bodě (o 120 výš než u vpusti)', () => {
    const { f } = roofPlan([vec(6000, 4000)]);
    const storeyId = Object.values(f.model.storeys).find((s) => s.name === 'Střecha')!.id;
    const [corner] = f.run('planLevelDim.create', { storeyId, point: vec(500, 500) });
    const [drain] = f.run('planLevelDim.create', { storeyId, point: vec(6000, 4000) });
    const r = f.editor.query('planLevelDim.list', { storeyId });
    const list = (r.ok ? r.data : []) as { id: string; z: number; text: string }[];
    const z = (id: string) => list.find((d) => d.id === id)!;
    expect(z(drain!).z).toBeCloseTo(3300);
    // Roh (500, 500): čtvercová vzdálenost od vpusti max(5500, 3500) = 5500 → 110 mm.
    expect(z(corner!).z).toBeCloseTo(3410);
    expect(z(corner!).text).toBe('+3,410');
  });
});
