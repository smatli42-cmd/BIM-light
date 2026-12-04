// Sloupek a patky v půdorysu a řezu (S5a; ČSN 01 3420 – průřezy kovů malé tloušťky se vyčerní, ČSN EN ISO
// 128-20 – neviditelné hrany čárkovaně).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { LINE_USE } from '../line-type/uses.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';

const K = 'katalog-schodiste 9b';

function scene() {
  const m = buildSample(findSample('schodiste-ocelove')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
  };
  const view = Object.values(ed.model.views).find((v) => ed.model.storeys[v.storeyId]?.name === '1.NP')!;
  return { ed, run, view };
}

const byRole = (ps: readonly Primitive[], role: string) => ps.filter((p) => p.source.role === role);

describe(`${K}: sloupek a patky v půdorysu (S5a)`, () => {
  it(`${K}: jemná podrobnost – sloupek proříznutý rovinou řezu perem řezu se šrafou, patky skrytou čarou`, () => {
    const { ed, view } = scene();
    const ps = drawView(ed.model, view.id).primitives;
    const cut = byRole(ps, 'sloupek v řezu');
    // Jekl: vnější obrys a díra, u obou schodišť.
    expect(cut).toHaveLength(4);
    for (const role of ['patka sloupku', 'patka pod nástupem']) {
      const lines = byRole(ps, role);
      expect(lines).toHaveLength(2);
      for (const l of lines) expect(l.kind === 'line' && l.stroke.lineType).toBe(LINE_USE.hidden);
    }
    expect(byRole(ps, 'ocel v řezu')).toHaveLength(0);
  });

  it(`${K}: hrubá podrobnost – sloupek vyčerněný, patky se nekreslí`, () => {
    const { ed, run, view } = scene();
    run('view.setDetail', { viewId: view.id, detail: 'coarse' });
    const ps = drawView(ed.model, view.id).primitives;
    expect(byRole(ps, 'ocel v řezu').length).toBeGreaterThan(0);
    expect(byRole(ps, 'patka sloupku')).toHaveLength(0);
  });
});

describe(`${K}: ocelové díly schodiště v řezu (S5a)`, () => {
  it(`${K}: řez přes sloupek – ocel v hrubé a střední podrobnosti vyčerněná (jako ocelový trám), beton ne`, () => {
    const { ed } = scene();
    const sec = Object.values(ed.model.sections).find((x) => x.kind === 'section')!;
    const ps = drawSection(ed.model, sec.id).primitives;
    const stairIds = new Set(Object.keys(ed.model.stairs));
    const fills = byRole(ps, 'ocel v řezu').filter((p) => stairIds.has(p.source.elementId ?? ''));
    expect(fills.length).toBeGreaterThan(0);
  });
});
