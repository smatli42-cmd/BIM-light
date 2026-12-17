// Okna a dveře řízené položkami kresby (navrh-nastaveni-zobrazeni, NZ3): volby otevírání dveří, rám dveří
// obrysem / profily, rám a sklo okna, okna a dveře nezávisle.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { plainGraphics } from '../style/items/plain.ts';
import type { ItemDetail, ItemLine } from '../style/items/types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawFillPlan } from './plan-draw.ts';

const G = {
  visible: true,
  cutPen: 5,
  projectionPen: 2,
  layerPen: 1,
  lineColor: '#123456',
  lineType: 'solid',
  fillColor: null,
  surfaceColor: null,
  surfaceTransparency: null,
  hatch: 'none',
  transparency: 0,
  endLines: true,
  refLine: false,
} as const;
const N = 'navrh-nastaveni-zobrazeni / NZ3';

function draw(
  template: string,
  patch: Record<string, Partial<ItemLine> | null> = {},
  detail: ItemDetail = 'medium',
) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(5000, 0));
  const [id] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const base = plainGraphics(G, detail);
  const gr: ElementGraphics = {
    effect: base.effect,
    item: (key) => {
      if (!(key in patch)) return base.item(key);
      const p = patch[key];
      const b = base.item(key);
      return !p || !b ? null : { ...b, ...p, options: { ...b.options, ...(p.options ?? {}) } };
    },
  };
  const opt = { scale: 100, sizes: f.model.display.paperSizes, cutPlane: 1000 };
  return drawFillPlan(f.model, f.model.openings[id as string]!, gr, opt);
}

const byRole = (prims: readonly Primitive[], role: string) => prims.filter((p) => p.source.role === role);
const pts = (p: Primitive) => (p.kind === 'line' ? p.points : []);

describe(`${N}: dveře v půdorysu`, () => {
  it(`${N}: výchozí otevírání = oblouk 90° (beze změny kresby)`, () => {
    const arc = byRole(draw('dvere-1k'), 'oblouk otvírání');
    expect(arc).toHaveLength(1);
    expect(pts(arc[0]!)).toHaveLength(13);
  });

  it(`${N}: otevírání čarou = spojnice dvou bodů, „bez“ = jen křídlo`, () => {
    const line = byRole(
      draw('dvere-1k', { 'door.planSwing': { options: { swing: 'line' } } }),
      'oblouk otvírání',
    );
    expect(pts(line[0]!)).toHaveLength(2);
    const none = draw('dvere-1k', { 'door.planSwing': { options: { swing: 'none' } } });
    expect(byRole(none, 'oblouk otvírání')).toHaveLength(0);
    expect(byRole(none, 'křídlo dveří')).toHaveLength(1);
  });

  it(`${N}: úhel otevření 45° – konec oblouku i křídlo pootočené, poloměr = šířka křídla`, () => {
    const at = (angle: number) => {
      const prims = draw('dvere-1k', { 'door.planSwing': { options: { angle } } });
      const arc = pts(byRole(prims, 'oblouk otvírání')[0]!);
      return { open: arc[0]!, closed: arc[12]! };
    };
    const a90 = at(90);
    const a45 = at(45);
    expect(a45.closed.x).toBeCloseTo(a90.closed.x, 6);
    expect(a45.closed.y).toBeCloseTo(a90.closed.y, 6);
    expect(Math.hypot(a45.open.x - a90.open.x, a45.open.y - a90.open.y)).toBeGreaterThan(100);
  });

  it(`${N}: úhel mimo 15–180° se ořízne`, () => {
    const a = pts(
      byRole(draw('dvere-1k', { 'door.planSwing': { options: { angle: 5 } } }), 'oblouk otvírání')[0]!,
    );
    const b = pts(
      byRole(draw('dvere-1k', { 'door.planSwing': { options: { angle: 15 } } }), 'oblouk otvírání')[0]!,
    );
    expect(a).toEqual(b);
  });

  it(`${N}: skryté otevírání = dveřní křídla se nekreslí`, () => {
    const prims = draw('dvere-1k', { 'door.planSwing': null });
    expect(byRole(prims, 'křídlo dveří')).toHaveLength(0);
    expect(byRole(prims, 'oblouk otvírání')).toHaveLength(0);
  });

  it(`${N}: rám dveří obrysem = jeden obdélník tenkou čarou, profily = ostění čarou řezu`, () => {
    const outline = byRole(draw('dvere-1k', { 'door.planFrame': { options: { form: 'outline' } } }), 'rám');
    expect(outline).toHaveLength(1);
    const profiles = byRole(draw('dvere-1k', { 'door.planFrame': { options: { form: 'profiles' } } }), 'rám');
    expect(profiles).toHaveLength(2);
    expect(profiles[0]!.kind === 'line' && profiles[0]!.stroke.pen).toBe(G.cutPen);
    expect(byRole(draw('dvere-1k', { 'door.planFrame': null }), 'rám')).toHaveLength(0);
  });
});

describe(`${N}: okna a dveře nezávisle`, () => {
  it(`${N}: kování a parapety oken neovlivní dveře a naopak`, () => {
    const off = { 'window.planHardware': null, 'window.sills': null };
    expect(draw('dvere-balkonove', off, 'fine').some((p) => p.source.role.includes('parapet'))).toBe(
      draw('dvere-balkonove', {}, 'fine').some((p) => p.source.role.includes('parapet')),
    );
    const win = draw('okno-2k', { 'door.sills': null }, 'fine');
    expect(win.some((p) => p.source.role.includes('parapet'))).toBe(true);
    expect(
      draw('okno-2k', { 'window.sills': null }, 'fine').some((p) => p.source.role.includes('parapet')),
    ).toBe(false);
  });

  it(`${N}: skrytý rám nebo sklo okna se nekreslí, zbytek okna zůstane`, () => {
    const noFrame = draw('okno-2k', { 'window.planFrame': null }, 'coarse');
    expect(byRole(noFrame, 'rám')).toHaveLength(0);
    expect(byRole(noFrame, 'sklo').length).toBeGreaterThan(0);
    const noGlass = draw('okno-2k', { 'window.planGlass': null }, 'coarse');
    expect(byRole(noGlass, 'sklo')).toHaveLength(0);
    expect(byRole(noGlass, 'rám').length).toBeGreaterThan(0);
  });
});
