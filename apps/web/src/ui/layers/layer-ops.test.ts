// Paměť „jen tato“ panelu Vrstvy (docs/maketa-panel-hladin.md, pravidlo 7): každý pohled si pamatuje své.
import { createEmptyProject, sequentialIds, type Id, type LayerState } from '@bim-light/core';
import { expect, it } from 'vitest';
import { layerOps, type PanelTarget } from './layer-ops.ts';
import { treeRows } from './tree-rows.ts';

const d = createEmptyProject(sequentialIds()).display;
const rows = treeRows(d, { annotations: true, shown: null, isOpen: () => false });
const base: LayerState = { visible: true, locked: false };

/** Pohled s vlastními stavy; `alt` = Alt + klik na Normální. */
function view(key: Id, hidden: string) {
  const named = (name: string) => rows.find((r) => r.layer.name === name)!;
  const states = new Map<Id, LayerState>([[named(hidden).layer.id, { ...base, visible: false }]]);
  const t = {
    key,
    state: (id: Id) => states.get(id) ?? base,
    setMany: (all: Record<Id, { mode?: string } | null>) => {
      for (const [id, st] of Object.entries(all))
        if (st) states.set(id, { ...base, visible: st.mode !== 'hidden' });
        else states.delete(id);
    },
  } as unknown as PanelTarget;
  const ops = () => layerOps({ d, t, rows, all: rows.map((r) => r.layer.id), readOnly: false });
  return {
    alt: (name: string) => ops().clickState(named(name), 'normal', { shiftKey: false, altKey: true }),
    hidden: () => rows.filter((r) => !t.state(r.layer.id).visible).map((r) => r.layer.name),
  };
}

it('maketa-panel-hladin / pravidlo 7: „jen tato“ v jiném pohledu nezapomene, co vrátit v prvním', () => {
  const a = view('a', 'Okna');
  const b = view('b', 'Desky');
  a.alt('Místnosti');
  expect(a.hidden()).toContain('Desky');
  b.alt('Dveře');
  a.alt('Místnosti');
  expect(a.hidden()).toEqual(['Okna']);
  b.alt('Dveře');
  expect(b.hidden()).toEqual(['Desky']);
});
