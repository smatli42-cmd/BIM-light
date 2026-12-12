import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { railingChecks } from './checks.ts';
import { allRailings, railingGeometry } from './geometry.ts';

const K = 'katalog-schodiste';

function scene() {
  const m = buildSample(findSample('zabradli')!, sequentialIds());
  return new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
}
const viewOf = (m: Model, storeyName: string) => {
  const st = Object.values(m.storeys).find((s) => s.name === storeyName)!;
  return Object.values(m.views).find((v) => v.storeyId === st.id)!;
};
const railPrims = (m: Model, storey: string) => {
  const ids = new Set(allRailings(m).map((r) => r.id));
  return drawView(m, viewOf(m, storey).id).primitives.filter((p) => ids.has(p.source.elementId ?? ''));
};
const lineTypes = (ps: readonly Primitive[]) =>
  new Set(ps.flatMap((p) => (p.kind === 'line' ? [p.stroke.lineType] : [])));

describe(`${K} 34: zábradlí v půdorysu, řezu a ve scéně cílového vzoru`, () => {
  it(`${K} 9b: scéna zabradli – tři zábradlí, lanka jednou trasou schodiště → hrana balkonu`, () => {
    const m = scene().model;
    const rails = allRailings(m);
    expect(rails).toHaveLength(3);
    const route = rails.find((r) => r.segments.length === 2)!;
    expect(route.segments.map((s) => s.kind)).toEqual(['stair', 'slab-edge']);
    const g = railingGeometry(m, route);
    if (typeof g === 'string') throw new Error(g);
    expect(g.type.infill.kind).toBe('cables');
    expect(g.path[g.path.length - 1]?.z).toBe(3000);
    // Balkon ve 3000 nad terénem: volná hloubka 3000 → 900; lanka lezitelná (výstraha).
    expect(railingChecks(g).find((c) => c.key === 'climb')?.ok).toBe(false);
    const terrace = rails.find((r) => r.segments[0]?.kind === 'free')!;
    const t = railingGeometry(m, terrace);
    if (typeof t === 'string') throw new Error(t);
    expect([Math.round(t.depth), t.height]).toEqual([600, 900]);
  });

  it(`${K} 34: podlaží nástupu – madlo jednou čarou, nad rovinou řezu čárkovaně; jemná = dvě čáry a sloupky`, () => {
    const ed = scene();
    const ps = railPrims(ed.model, '1.NP');
    expect(lineTypes(ps)).toEqual(new Set(['solid', 'dash-double-dot-fine']));
    expect(ps.some((p) => p.source.role === 'sloupek')).toBe(false);
    const n = ps.filter((p) => p.source.role === 'madlo').length;
    ed.execute('view.setDetail', { viewId: viewOf(ed.model, '1.NP').id, detail: 'fine' });
    const fine = railPrims(ed.model, '1.NP');
    expect(fine.filter((p) => p.source.role === 'madlo').length).toBe(2 * n);
    expect(fine.some((p) => p.source.role === 'sloupek')).toBe(true);
  });

  it(`${K} 23: podlaží nad – zábradlí schodiště i balkonu plně`, () => {
    const ps = railPrims(scene().model, '2.NP');
    expect(ps.length).toBeGreaterThan(0);
    expect(lineTypes(ps)).toEqual(new Set(['solid']));
  });

  it(`${K} 34: řez A podél spodního ramene – zábradlí v řezu nebo pohledu`, () => {
    const m = scene().model;
    const sec = Object.values(m.sections).find((s) => s.kind === 'section')!;
    const ids = new Set(allRailings(m).map((r) => r.id));
    const ps = drawSection(m, sec.id).primitives.filter((p) => ids.has(p.source.elementId ?? ''));
    expect(ps.length).toBeGreaterThan(0);
  });
});
