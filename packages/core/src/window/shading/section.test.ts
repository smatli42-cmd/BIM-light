// Kastlík a žaluzie v řezu podle příkladů v docs/navrh-venkovni-zaluzie.md: výřez jen před nosnou stěnou, okna bez
// stínění beze změny.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../../covering/polygon.ts';
import { wallCut } from '../../section/cut.ts';
import { drawSection } from '../../section/draw.ts';
import { sectionFrame } from '../../section/frame.ts';
import { acrossWindow, shadingSetup, WALLS, type ShadingSetup } from '../../testing/shading-fixture.ts';
import type { ShadingOptions } from './types.ts';

const T = 'návrh venkovních žaluzií';
type Setup = ReturnType<typeof shadingSetup>;

/** Plochy vrstev stěny v řezu středem okna (pořadí skladby). */
function layerAreas(s: Setup): number[] {
  const f = sectionFrame(acrossWindow(s));
  const out: number[] = [];
  for (const p of wallCut(s.f.model, s.wall(), f, null))
    if (p.layer !== undefined) out[p.layer] = (out[p.layer] ?? 0) + polygonsArea(p.shapes);
  return out.map(Math.round);
}

const lost = (o: ShadingSetup, shading: ShadingOptions) => {
  const s = shadingSetup(o);
  const before = layerAreas(s);
  s.shade(shading);
  return layerAreas(s).map((a, i) => (before[i] ?? 0) - a);
};

/** Řez oknem jako kresba; `role` = díly stínění. */
function drawing(s: Setup, style = 'Projekt') {
  const { points } = acrossWindow(s);
  const [id] = s.f.run('section.create', {
    points,
    direction: 'left',
    depth: 3000,
    styleId: s.f.style(style),
  });
  return drawSection(s.f.model, id as string).primitives;
}
const roles = (ps: ReturnType<typeof drawing>) =>
  ps.flatMap((p) => (p.source?.role && /žaluzie|stínění/.test(p.source.role) ? [p] : []));
const zs = (ps: ReturnType<typeof drawing>, role: string) =>
  ps.flatMap((p) => (p.kind === 'line' && p.source?.role === role ? p.points.map((q) => q.y) : []));

describe(`${T}: řez`, () => {
  it(`${T} / příklad 1: kastlík vyřízne izolaci a mezeru, nosná stěna zůstane celá`, () => {
    const [core, insulation, gap, cover] = lost({}, { kind: 'Z-90' });
    expect(core).toBe(0);
    // Izolace: 90 z 160 mm na výšku 250. Mezera: celých 40 × 250. Obklad v nadpraží už není zalomený.
    expect(insulation).toBe(90 * 250);
    expect(gap).toBe(40 * 250);
    // Dřív obklad končil o svou tloušťku níž a pokračoval 200 mm k rámu.
    expect(cover).toBe(20 * 20 + 20 * 200);
  });

  it(`${T} / příklad 3: pod omítkou – izolace o 145 mm, omítka před kastlíkem zůstane`, () => {
    const [core, insulation, plaster] = lost({ layers: WALLS.plaster }, { kind: 'Z-90' });
    expect([core, insulation]).toEqual([0, 145 * 250]);
    expect(plaster).toBe(5 * 5 + 5 * 200);
  });

  it(`${T} / příklad 8: přiznaný kastlík stěnu neřeže`, () => {
    expect(lost({ layers: WALLS.bare, frame: 135 }, { kind: 'Z-90' })).toEqual([0, 0]);
  });

  it(`${T} / obklad níž než kastlík: 40 mm obkladu přibude pod kastlíkem`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    const before = layerAreas(s)[3] ?? 0;
    s.shade({ coverDrop: 40 });
    expect((layerAreas(s)[3] ?? 0) - before).toBe(20 * 40);
  });

  it(`${T} / kresba: svazek 215 dosedá na spodní hranu kastlíku, lišta stojí pod ním`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    const ps = drawing(s);
    const bottom = s.reveal().place.bottom;
    const range = (role: string) => {
      const z = zs(ps, role);
      return [Math.min(...z) - bottom, Math.max(...z) - bottom];
    };
    expect(range('žaluzie v řezu')).toEqual([1470, 1685]);
    expect(range('kastlík stínění v řezu')).toEqual([1705, 1720]);
    expect(range('vodicí lišta stínění')).toEqual([0, 1470]);
  });

  it(`${T} / příklad 7: stažená z 50 % končí 735 pod kastlíkem a lamely mají rozteč 80`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90', drawn: 50 });
    const ps = drawing(s);
    const bottom = s.reveal().place.bottom;
    expect(1470 - (Math.min(...zs(ps, 'žaluzie v řezu')) - bottom)).toBe(735);
    const slats = roles(ps).filter((p) => p.kind === 'line' && !p.closed);
    expect(slats.length).toBeGreaterThan(5);
    const mids = slats.map((p) => (p.kind === 'line' ? (p.points[0]!.y + p.points[1]!.y) / 2 : 0));
    expect(mids[0]! - mids[1]!).toBeCloseTo(80, 6);
  });

  it(`${T} / kresba: v hrubé podrobnosti a po skrytí položek stylu se nekreslí nic`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    expect(roles(drawing(s, 'Studie'))).toEqual([]);
    expect(roles(drawing(s)).length).toBeGreaterThan(0);
  });

  it(`${T} / okno bez stínění: po odebrání je řez do poslední čáry stejný jako předtím`, () => {
    const s = shadingSetup();
    const before = drawing(s);
    s.shade({ kind: 'Z-90' });
    expect(drawing(s)).not.toEqual(before);
    s.shade(null);
    expect(s.op().fill && 'shading' in s.op().fill!).toBe(false);
    expect(drawing(s)).toEqual(before);
  });
});
