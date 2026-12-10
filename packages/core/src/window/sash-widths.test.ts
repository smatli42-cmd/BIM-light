// Nesymetrické okno (připomínka uživatele 2026-12-10): šířka křídel dvoukřídlého okna se sloupkem i se
// štulpem – šířka jednoho dílu, druhý dopočte zbytek (mřížka polí, základ 18, příkaz windowType.setSplit).
// Půdorysná značka, pohled a 3D se překreslí podle šířek.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { dividerSizes } from '../panel-grid/edit.ts';
import { typeSummary } from '../queries/windows.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { windowElevation } from './elevation.ts';
import { fillPlace } from './place.ts';
import { fillSolids } from './solids.ts';

function setup(template: string) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const id = o as string;
  const projekt = Object.values(f.model.display.styles).find((x) => x.name === 'Projekt')!;
  f.run('view.setStyle', { viewId: f.viewId, styleId: projekt.id });
  const swings = () =>
    drawView(f.model, f.viewId).primitives.filter(
      (p): p is Extract<Primitive, { kind: 'line' }> =>
        p.kind === 'line' && p.source.elementId === id && p.source.role === 'otevírání',
    );
  // Poloměr obloučku = šířka křídla (od závěsu k volné straně).
  const radii = () =>
    swings()
      .map((s) => Math.hypot(s.points[1]!.x - s.points[0]!.x, s.points[1]!.y - s.points[0]!.y))
      .sort((a, b) => a - b);
  return { f, id, typeId: t as string, radii, type: () => f.model.windowTypes[t as string]! };
}

describe('připomínka uživatele 2026-12-10: nesymetrické dvoukřídlé okno', () => {
  for (const [template, bar] of [
    ['okno-2k', 'sloupek'],
    ['okno-stulp', 'štulp'],
  ] as const)
    it(`základ 18: ${template} (${bar}) – šířka levého dílu 500, pravý zbytek; značka, pohled i 3D podle šířek`, () => {
      const { f, id, typeId, radii, type } = setup(template);
      const W = fillPlace(f.model, f.model.openings[id]!)!.width;
      const fw = type().frame.width;
      const r0 = radii();
      expect(r0).toHaveLength(2);
      expect(r0[0]).toBeCloseTo(r0[1]!, 6); // šablona je symetrická
      const solids0 = JSON.stringify(fillSolids(f.model, f.model.openings[id]!));
      f.run('windowType.setSplit', { typeId, path: [], sizes: [500, null] });
      // Pohled: hranice dílů 500 mm od rámu, osa sloupku / štulpu tam, pravý díl zbytek.
      const el = windowElevation(type());
      const split = el.splits.find((s) => s.path.length === 0)!;
      expect(split.bounds[1]).toBe(500);
      expect(split.rect.x0 + split.bounds[1]!).toBe(fw + 500);
      // Půdorys: křídla sahají pod rám / sloupek o půl jeho šířky, oblouček = šířka křídla.
      const left = fw + 500 - fw / 2;
      const right = W - fw / 2 - (fw + 500);
      expect(radii()[0]).toBeCloseTo(Math.min(left, right), 6);
      expect(radii()[1]).toBeCloseTo(Math.max(left, right), 6);
      // 3D: tělesa okna se změní.
      expect(JSON.stringify(fillSolids(f.model, f.model.openings[id]!))).not.toBe(solids0);
      // Dotaz pro AI vrací šířky polí ve světlosti rámu.
      const q = typeSummary(f.model, type());
      const barW = bar === 'sloupek' ? fw : 0;
      expect(q.panels.map((p) => p.width)).toEqual([500 - barW / 2, W - 2 * fw - 500 - barW / 2]);
    });

  it('základ 18: tažení dělení – velikosti dílů z nové polohy hranice, poslední díl zbytek, meze', () => {
    expect(dividerSizes([null, null], 1000, 0, 420.4, 100)).toEqual([420, null]);
    expect(dividerSizes([null, null], 1000, 0, 980, 100)).toEqual([900, null]);
    expect(dividerSizes([null, null], 1000, 0, -50, 100)).toEqual([100, null]);
    // Tři díly: posun druhé hranice drží první díl a poslední zůstane zbytek.
    expect(dividerSizes([300, null, null], 900, 1, 700, 50)).toEqual([300, 400, null]);
    // Kontrola rozdílu: mez větší než polovina sousedních dílů – hranice zůstane mezi sousedy.
    expect(dividerSizes([null, null], 200, 0, 0, 150)).toEqual([100, null]);
  });
});
