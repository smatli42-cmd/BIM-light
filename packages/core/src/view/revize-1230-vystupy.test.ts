// Revize vzhledu kresby a 3D 30. 12. 2026 (docs/revize/2026-12-30-vzhled-a-3d.md): vzhled a skrytí se projeví ve
// všech výstupech stejně.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { itemOf } from '../rules/items.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/index.ts';
import { drawSection } from '../section/draw.ts';
import { DEMOLISHED_SURFACE } from '../style/presets/rules.ts';
import { SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { viewSolids } from '../view-3d-drawing/index.ts';
import { drawView } from './draw-view.ts';
import { treeLayerIdOf } from './item-layer.ts';

const R = 'revize 2026-12-30-vzhled-a-3d';
const sample = (key: string): Model => buildSample(findSample(key)!, sequentialIds());

describe(`${R}: bourané je ve 3D žluté a průhledné u všech druhů prvků`, () => {
  const house = sample('dum');
  const view = Object.values(house.views3d)[0]!;
  const phase = Object.values(house.display.overrideCombinations).find((c) => c.name.includes('bourací'))!;
  const own = { ...view, phaseFilterId: phase.id };
  const kinds = ['stairs', 'railings', 'cabinets', 'items', 'worktops'] as const;

  it.each(kinds)(`${R}: %s`, (part) => {
    const all = Object.entries(house[part] ?? {}).map(([id, x]) => [id, { ...x, status: 'demolished' }]);
    const m = { ...house, [part]: Object.fromEntries(all) } as Model;
    const ids = new Set(all.map(([id]) => id));
    const solids = viewSolids(m, own).filter((s) => ids.has(s.elementId));
    expect(solids.length).toBeGreaterThan(0);
    for (const s of solids) expect(s).toMatchObject({ color: DEMOLISHED_SURFACE, opacity: 0.5 });
  });
});

describe(`${R}: skrytý prvek po sobě v kresbě nic nenechá`, () => {
  it(`${R}: značka skrytá pravidlem nebo přepisem nenechá bílou masku`, () => {
    const m = sample('znacky');
    const masks = (mm: Model) =>
      Object.keys(mm.views).flatMap((id) =>
        drawView(mm, id).primitives.filter(
          (p) => p.source.role === SYMBOL_MASK_ROLE && mm.symbols?.[p.source.elementId as Id],
        ),
      );
    expect(masks(m).length).toBeGreaterThan(0);
    const elementOverrides = Object.fromEntries(
      Object.keys(m.symbols ?? {}).map((id) => [id, { visible: false }]),
    );
    const views = Object.fromEntries(
      Object.entries(m.views).map(([id, v]) => [id, { ...v, elementOverrides }]),
    );
    expect(masks({ ...m, views })).toEqual([]);
  });

  it(`${R}: vypnutá vrstva Předměty skryje i obrys spotřebiče za dvířky`, () => {
    const m = sample('nozky');
    const s = Object.values(m.sections).find((x) => x.name === 'Linka')!;
    const hidden = (mm: Model) =>
      drawSection(mm, s.id).primitives.filter((p) => p.source.role === 'skrytý spotřebič');
    const id = hidden(m)[0]?.source.elementId as Id;
    expect(itemOf(m, id)?.kind).toBe('item');
    const layerStates = { [treeLayerIdOf(m, id)!]: { visible: false, locked: false } };
    const off = { ...s, local: { ...s.local, layerStates } };
    expect(hidden({ ...m, sections: { ...m.sections, [s.id]: off } })).toEqual([]);
  });
});

describe(`${R}: izolace ve 3D`, () => {
  it(`${R}: izolované okno je ve 3D vidět i bez stěny, jako v půdorysu`, () => {
    const m = sample('dum');
    const view = { ...Object.values(m.views3d)[0]!, storeyIds: null };
    const id = Object.values(m.openings).find((o) => o.fill)!.id;
    const shown = (own: object) => [...new Set(viewSolids(m, { ...view, ...own }).map((s) => s.elementId))];
    expect(shown({ temporary: { mode: 'isolate', elementIds: [id] } })).toEqual([id]);
    expect(shown({ temporary: { mode: 'hide', elementIds: [m.openings[id]!.hostId] } })).not.toContain(id);
  });
});

describe(`${R}: vrstvy a výkazy`, () => {
  it(`${R}: vypnuté vrstvy z výkazů nic neuberou`, () => {
    const m = sample('dum');
    const off = Object.fromEntries(
      Object.keys(m.display.layers).map((id) => [id, { visible: false, locked: false }]),
    );
    const local = { layerStates: off };
    const each = <T extends { local: object }>(rec: Readonly<Record<Id, T>>) =>
      Object.fromEntries(
        Object.entries(rec).map(([id, v]) => [id, { ...v, local: { ...v.local, ...local } }]),
      );
    const hidden = { ...m, views: each(m.views), sections: each(m.sections), views3d: each(m.views3d) };
    const planId = Object.keys(m.views)[0]!;
    expect(drawView(hidden, planId).primitives.length).toBeLessThan(drawView(m, planId).primitives.length);
    const tables = (x: Model) => Object.values(x.schedules).map((d) => computeSchedule(x, d));
    expect(tables(m).length).toBeGreaterThan(0);
    expect(tables(hidden)).toEqual(tables(m));
  });
});
