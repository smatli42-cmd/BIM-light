import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { plainGraphics } from '../style/items/plain.ts';
import { drawFillPlan } from './plan-draw.ts';
import { fillSolids, GLASS_OPACITY } from './solids.ts';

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

function setup(template: string, sill?: number) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(5000, 0));
  const [o] = f.run('window.place', {
    wallId: w,
    template,
    offset: 2000,
    openSide: 'ref',
    ...(sill !== undefined ? { sill } : {}),
  });
  return { f, o: f.model.openings[o as string]! };
}

const roles = (prims: readonly { source: { role: string } }[]) => [
  ...new Set(prims.map((p) => p.source.role)),
];
const SIZES = fixture().model.display.paperSizes;
const opt = { scale: 100, sizes: SIZES, cutPlane: 1000 };
/** Grafika prvku bez stylu: tovární položky kresby pro podrobnost. */
const gx = (detail: 'coarse' | 'medium' | 'fine') => plainGraphics(G, detail);

describe('katalog okna-dveře 16, 17, 19: kresba a 3D', () => {
  it('katalog okna-dveře 16: okno ve třech podrobnostech, pera jen z grafiky', () => {
    const { f, o } = setup('okno-2k');
    // Hrubá (vzor uživatele 2026-12-10): rám a sloupek, sklo v ose rámu, čáry lící – bez křídel; naznačení
    // otevírání a vyklápění mají tovární položky ve všech podrobnostech (NZ3: grafika z katalogu, ne prázdná).
    expect(roles(drawFillPlan(f.model, o, gx('coarse'), opt))).toEqual([
      'líc v otvoru',
      'rám',
      'sloupek',
      'sklo',
      'otevírání',
      'vyklápění',
    ]);
    expect(roles(drawFillPlan(f.model, o, gx('coarse'), opt))).not.toContain('křídlo');
    const medium = drawFillPlan(f.model, o, gx('medium'), opt);
    expect(roles(medium)).toEqual(
      expect.arrayContaining(['rám', 'sloupek', 'vnitřní parapet', 'vnější parapet', 'sklo', 'popiska okna']),
    );
    expect(roles(drawFillPlan(f.model, o, gx('fine'), opt))).toContain('křídlo');
    for (const p of medium) if (p.kind === 'line') expect([5, 2]).toContain(p.stroke.pen);
  });

  it('pokyn uživatele 2026-11-30 (nahrazuje katalog 17): popiska okna = kroužek s označením O01', () => {
    const { f, o } = setup('okno-1k');
    const texts = drawFillPlan(f.model, o, gx('medium'), opt).flatMap((p) =>
      p.kind === 'text' ? [p.text] : [],
    );
    expect(texts).toEqual(['O01']);
  });

  it('ČSN 01 3420: dveře mají křídlo a oblouk otvírání do strany otvírání, bez parapetu', () => {
    const { f, o } = setup('dvere-1k');
    const prims = drawFillPlan(f.model, o, gx('coarse'), opt);
    expect(roles(prims)).toEqual(expect.arrayContaining(['křídlo dveří', 'oblouk otvírání']));
    const arc = prims.find((p) => p.source.role === 'oblouk otvírání');
    // Otvírání na referenční líc (y ≥ 0 je ve stěně, strana otvírání má y < 0 nebo > 300).
    const ys = arc && arc.kind === 'line' ? arc.points.map((q) => q.y) : [];
    expect(Math.max(...ys.map(Math.abs))).toBeCloseTo(700);
  });

  it('rozhodnutí 2 + STAV-rovina-rezu 1, 2: okno řezem i nad rovinou (parapet pod 2 000), nadsvětlík ne', () => {
    const glass = (f: ReturnType<typeof fixture>) =>
      drawView(f.model, f.viewId).primitives.some((p) => p.source.role === 'sklo');
    expect(glass(setup('okno-1k').f)).toBe(true);
    expect(glass(setup('okno-1k', 1500).f)).toBe(true);
    expect(glass(setup('okno-kulate', 2200).f)).toBe(false);
  });

  it('katalog okna-dveře 19: 3D – rám, křídlo, průhledné sklo, parapety; zábradlí u francouzského okna', () => {
    const { f, o } = setup('okno-1k');
    const parts = fillSolids(f.model, o);
    expect(roles(parts.map((p) => ({ source: { role: p.role } })))).toEqual([
      'frame',
      'sash',
      'glass',
      'sill',
    ]);
    expect(parts.find((p) => p.role === 'glass')?.opacity).toBe(GLASS_OPACITY);
    expect(parts.every((p) => p.mesh.length % 9 === 0 && p.mesh.length > 0)).toBe(true);
    const fr = setup('okno-francouzske');
    expect(fillSolids(fr.f.model, fr.o).some((p) => p.role === 'railing')).toBe(true);
  });
});
