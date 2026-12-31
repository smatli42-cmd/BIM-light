// Stínění v půdorysu, na fasádě, ve 3D a ve výkazu vrstev podle příkladů v docs/navrh-venkovni-zaluzie.md.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../../drawing/primitives.ts';
import { vec } from '../../geometry/index.ts';
import { wallQuantities } from '../../schedule/quantities.ts';
import { drawSection } from '../../section/draw.ts';
import { openingFill3d } from '../../solids-3d/fill-solids-3d.ts';
import { solidVolume } from '../../testing/reveal-fixture.ts';
import { wallSolids } from '../../solids-3d/solids.ts';
import { shadingSetup, WALLS } from '../../testing/shading-fixture.ts';
import { drawView } from '../../view/draw-view.ts';
import { shadingSolids } from './solids.ts';

const T = 'návrh venkovních žaluzií';
type Setup = ReturnType<typeof shadingSetup>;

const plan = (s: Setup, style = 'Projekt') => {
  s.f.run('view.setStyle', { viewId: s.f.viewId, styleId: s.f.style(style) });
  return drawView(s.f.model, s.f.viewId).primitives;
};
const facade = (s: Setup, style = 'Projekt') => {
  // Stěna leží v ose x; vnější líc je na straně, kam ukazuje hloubka 0 od líce.
  const r = s.reveal();
  const outsideUp = r.place.inward < 0 === s.wall().path.start.x < s.wall().path.end.x;
  const y = outsideUp ? 3000 : -3000;
  const [id] = s.f.run('section.create', {
    start: outsideUp ? vec(9000, y) : vec(-1000, y),
    end: outsideUp ? vec(-1000, y) : vec(9000, y),
    kind: 'elevation',
    styleId: s.f.style(style),
  });
  return drawSection(s.f.model, id as string).primitives;
};
const lines = (ps: readonly Primitive[], role: RegExp) =>
  ps.flatMap((p) => (p.kind === 'line' && role.test(p.source.role) ? [p] : []));
const span = (xs: readonly number[]) => Math.max(...xs) - Math.min(...xs);

describe(`${T}: půdorys`, () => {
  it(`${T} / kresba: obrys kastlíku 1430 × 130 čárou „nad rovinou řezu“, zkratka VŽ a dvě lišty`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    const ps = plan(s);
    const [box, ...more] = lines(ps, /^kastlík stínění$/);
    expect(more).toEqual([]);
    expect(span(box!.points.map((p) => p.x))).toBeCloseTo(1430, 6);
    expect(span(box!.points.map((p) => p.y))).toBeCloseTo(130, 6);
    expect(box!.stroke.lineType).toBe('dash-double-dot-fine');
    expect(
      ps.flatMap((p) => (p.kind === 'text' && p.source.role === 'zkratka stínění' ? [p.text] : [])),
    ).toEqual(['VŽ']);
    const rails = lines(ps, /^vodicí lišta stínění$/);
    expect(rails.map((r) => span(r.points.map((p) => p.x)))).toEqual([20, 20]);
    expect(span(rails.flatMap((r) => r.points.map((p) => p.x)))).toBeCloseTo(1400, 6);
  });

  it(`${T} / kresba: v hrubé podrobnosti a bez stínění v půdorysu nic, okno se nemění`, () => {
    const s = shadingSetup();
    const before = plan(s, 'Studie');
    const detailed = plan(s);
    s.shade({ kind: 'Z-90' });
    expect(plan(s, 'Studie')).toEqual(before);
    s.shade(null);
    expect(plan(s)).toEqual(detailed);
  });
});

describe(`${T}: fasáda`, () => {
  it(`${T} / příklad 7: vytažená žaluzie není vidět, jen lišty`, () => {
    const s = shadingSetup();
    const before = facade(s);
    s.shade({ kind: 'Z-90' });
    const own = (ps: readonly Primitive[]) => lines(ps, /./).filter((p) => p.source.elementId === s.id);
    const added = own(facade(s)).length - own(before).length;
    // Dvě lišty po čtyřech hranách; okno samo se nezakryje.
    expect(added).toBeGreaterThan(0);
    expect(added).toBeLessThanOrEqual(8);
    expect(lines(facade(s), /lamela/)).toEqual([]);
  });

  it(`${T} / příklad 7: stažená z 50 % zakryje horních 735 mm okna`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90', drawn: 50 });
    const { bottom } = s.reveal().place;
    const ps = facade(s);
    const slats = lines(ps, /lamela/).flatMap((p) => p.points.map((q) => q.y - bottom));
    expect(slats.length).toBeGreaterThan(8);
    expect(Math.min(...slats)).toBeGreaterThan(735);
    // Pod žaluzií nic z okna: žádná jeho hrana ani značka nezačíná mezi lamelami uprostřed šířky.
    const mid = lines(ps, /otvírání|kování/).filter((p) => p.points.every((q) => q.y - bottom > 740));
    expect(mid).toEqual([]);
  });

  it(`${T} / příklad 8: přiznaný kastlík je na fasádě vidět, za obkladem ne`, () => {
    const added = (s: Setup) => {
      const count = () =>
        lines(facade(s), /pohledová hrana/).filter((p) => p.source.elementId === s.id).length;
      const before = count();
      s.shade({ kind: 'Z-90', rails: 'recessed' });
      return count() - before;
    };
    expect(added(shadingSetup({ layers: WALLS.bare, frame: 135 }))).toBeGreaterThan(0);
    expect(added(shadingSetup())).toBe(0);
  });
});

describe(`${T}: 3D a výkaz`, () => {
  const total = (s: Setup) => wallSolids(s.f.model, s.wall()).reduce((sum, x) => sum + solidVolume(x), 0);

  it(`${T} / příklad 1: 3D vyřízne kastlík z izolace a mezery, nosná stěna zůstane`, () => {
    const s = shadingSetup();
    const core = () => solidVolume(wallSolids(s.f.model, s.wall())[0]!);
    const before = { all: total(s), core: core() };
    s.shade({ kind: 'Z-90' });
    expect(core()).toBeCloseTo(before.core, 0);
    // Kastlík 1430 × 250 × 130 a obklad, který se v nadpraží už nezalamuje.
    const cover = 1460 * 20 * 200 + 1500 * 20 * 20;
    expect((before.all - total(s) - 1430 * 250 * 130) / cover).toBeGreaterThan(0.8);
    expect((before.all - total(s) - 1430 * 250 * 130) / cover).toBeLessThan(1.05);
  });

  it(`${T} / izolace za kastlíkem z jiného materiálu je ve 3D vlastní těleso`, () => {
    const s = shadingSetup();
    const materialId = s.f.model.wallTypes[s.wall().typeId]!.bands[0]!.layers[0]!.materialId;
    s.shade({ kind: 'Z-90' });
    const before = wallSolids(s.f.model, s.wall());
    s.shade({ materialId });
    const after = wallSolids(s.f.model, s.wall());
    const own = after.filter((x) => x.mesh && x.materialId === materialId);
    expect(own.map((x) => Math.round(solidVolume(x)))).toEqual([1430 * 250 * 70]);
    expect(total(s)).toBeCloseTo(
      before.reduce((a, x) => a + solidVolume(x), 0),
      0,
    );
  });

  it(`${T} / 3D: desky, svazek a lišty; stažená žaluzie má lamely navíc, bez stínění nic`, () => {
    const s = shadingSetup();
    const parts = () => shadingSolids(s.f.model, s.op()).map((x) => x.role);
    const view = s.f.model.views[s.f.viewId]!;
    const window = openingFill3d(s.f.model, view, s.op()).length;
    expect(parts()).toEqual([]);
    s.shade({ kind: 'Z-90' });
    expect(parts().filter((r) => r === 'rail')).toHaveLength(2);
    expect(parts().filter((r) => r === 'box')).toHaveLength(3);
    expect(openingFill3d(s.f.model, view, s.op()).length).toBe(window + parts().length);
    const folded = parts().length;
    s.shade({ drawn: 100 });
    expect(parts().length).toBeGreaterThan(folded + 10);
  });

  it(`${T} / příklad 9: izolace ubude o 0,032 m³, plocha obkladu se nezmění`, () => {
    const s = shadingSetup();
    const layers = () => wallQuantities(s.f.model, s.wall(), 0).layers;
    const before = layers();
    s.shade({ kind: 'Z-90' });
    const after = layers();
    expect((before[1]?.volume ?? 0) - (after[1]?.volume ?? 0)).toBeCloseTo(0.032175, 6);
    expect(after.map((l) => l.area)).toEqual(before.map((l) => l.area));
    expect([after[0]?.volume, after[3]?.volume]).toEqual([before[0]?.volume, before[3]?.volume]);
  });
});
