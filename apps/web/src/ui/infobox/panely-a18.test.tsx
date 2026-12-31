// Panely, které umějí totéž co příkazy pro AI (návrhy 30. 12., A18).
import { buildSample, SAMPLES, sequentialIds, stairGeometry, type Model, type Stair } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { slabCreateParams } from '../../session/slab-defaults.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';

installPanelDom();
const { NewSlabInfo } = await import('./SlabInfo.tsx');
const { ApplianceTypeSection } = await import('../item/ApplianceInfo.tsx');
const { StairDivisionSection } = await import('../stair/StairDivisionSection.tsx');

const T = 'návrhy 12-30 / A18';
const slabType = (m: Model, fn: string) =>
  Object.values(m.slabTypes).find((t) => t.slabFunction === fn)?.id ?? '';

describe(T, () => {
  it(`${T} 1: horní hrana nové desky 200, prázdné pole = podle funkce, i po změně typu`, () => {
    const s = new Session();
    const p = panel(() => <NewSlabInfo s={s} />);
    s.slab.typeId = slabType(s.model, 'floor');
    p.pick('new-slab-top', '200');
    expect(slabCreateParams(s)).toMatchObject({ topOffset: 200 });
    p.pick('new-slab-top', '');
    expect(slabCreateParams(s)).not.toHaveProperty('topOffset');
    s.slab.typeId = slabType(s.model, 'ceiling');
    const rect = { a: { x: 0, y: 0 }, b: { x: 3000, y: 2000 } };
    const r = s.run('slab.create', { ...slabCreateParams(s), rect });
    const slab = r.ok ? s.model.elements[r.created[0] ?? ''] : undefined;
    expect(slab?.category === 'slab' && slab.topOffset).toBe(s.model.storeys[s.storeyId]?.height);
  });

  it(`${T} 2: nika trouby 560–568 × 585–595 × 550 jde zadat, opačné meze se odmítnou`, () => {
    const s = new Session();
    const at = { template: 'oven', storeyId: s.storeyId, point: { x: 0, y: 0 } };
    const r = s.run('item.place', at);
    if (!r.ok) throw new Error(r.error.message);
    const type = () => Object.values(s.model.itemTypes).find((t) => t.appliance);
    const section = () => {
      const t = type();
      return t ? <ApplianceTypeSection s={s} type={t} /> : null;
    };
    const p = panel(section);
    p.click('appliance-niche-remove');
    expect(type()?.appliance?.niche).toBeUndefined();
    p.click('appliance-niche-add');
    p.type('appliance-niche-width-max', '570');
    p.type('appliance-niche-width-max', '568');
    const want = { width: { min: 560, max: 568 }, height: { min: 585, max: 595 }, depth: 550 };
    expect(type()?.appliance?.niche).toEqual(want);
    p.type('appliance-niche-width-min', '570');
    expect(type()?.appliance?.niche).toEqual(want);
  });

  it(`${T} 3: výstupní čára „od pravého 300“ dá totéž co příkaz pro AI`, () => {
    const open = () => {
      const sample = SAMPLES.find((x) => x.key === 'schodiste-kolize');
      if (!sample) throw new Error('ukázka chybí');
      const s = new Session(buildSample(sample, sequentialIds()));
      return { s, st: () => Object.values(s.model.stairs)[0] as Stair };
    };
    const a = open();
    const p = panel(() => <StairDivisionSection s={a.s} st={a.st()} />);
    p.pick('stair-walk-from', 'right');
    p.type('stair-walk-offset', '250');
    p.type('stair-walk-offset', '300');
    const b = open();
    b.s.run('stair.setDivision', { stairId: b.st().id, walkline: { from: 'right', offset: 300 } });
    expect(a.st().division.walkline).toEqual({ from: 'right', offset: 300 });
    expect(stairGeometry(a.s.model, a.st())).toEqual(stairGeometry(b.s.model, b.st()));
    p.pick('stair-walk-from', 'norm');
    expect(a.st().division.walkline).toBe('norm');
  });

  it(`${T} 4: vrstva 99 999 mm se odmítne, 10 000 projde`, () => {
    const s = new Session();
    const typeId = s.wallTypeId;
    const set = (thickness: number) => s.run('wallType.updateLayer', { typeId, layerIndex: 0, thickness });
    const r = set(99999);
    expect(r.ok ? '' : r.error.message).toContain('nejvýš 10 000');
    expect(set(10000).ok).toBe(true);
    const slab = { typeId: Object.keys(s.model.slabTypes)[0], layerIndex: 0, thickness: 99999 };
    expect(s.run('slabType.updateLayer', slab).ok).toBe(false);
  });
});
