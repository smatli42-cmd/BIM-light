// Značka schodiště v info boxu nad položkami kresby (navrh-nastaveni-zobrazeni, NZ5): ukazuje platné hodnoty
// pohledu a mění to patro, které platí – styl, nebo místní úpravu pohledu.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import {
  stairSymbolCheckEdit,
  stairSymbolChecks,
  stairSymbolEdit,
  stairSymbolFields,
  stairSymbolLocal,
  SYMBOL_OFF,
  type SymbolEdit,
} from './symbol-form.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ5';

function setup() {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Značka'), { registry: createCoreRegistry(), newId });
  const id = Object.keys(ed.model.views)[0]!;
  ed.execute('view.setDetail', { viewId: id, detail: 'medium' });
  const view = () => ed.model.views[id]!;
  const apply = (e: SymbolEdit) => expect(ed.execute('display.setItems', e).ok).toBe(true);
  const value = (f: string) => stairSymbolFields(ed.model.display, view()).find((x) => x.id === f)?.value;
  return { ed, id, view, apply, value };
}

describe(`${N}: značka schodiště v info boxu`, () => {
  it(`${N}: výchozí hodnoty ČSN; „žádný“ položku skryje a další volba ji zase ukáže`, () => {
    const { ed, view, apply, value } = setup();
    expect(stairSymbolFields(ed.model.display, view()).map((f) => f.value)).toEqual([
      'zigzag',
      'flights',
      'ends',
      'building',
      'whole',
    ]);
    apply(stairSymbolEdit(ed.model.display, view(), 'numbers', SYMBOL_OFF));
    expect(value('numbers')).toBe(SYMBOL_OFF);
    expect(value('numbering')).toBe('building');
    apply(stairSymbolEdit(ed.model.display, view(), 'numbers', 'all'));
    expect(value('numbers')).toBe('all');
  });

  it(`${N}: mění styl; má-li pohled položku upravenou místně, mění místní úpravu`, () => {
    const { ed, id, view, apply, value } = setup();
    const e = stairSymbolEdit(ed.model.display, view(), 'break', 'double');
    expect(e).toMatchObject({ styleId: view().styleId });
    apply(e);
    expect(stairSymbolLocal(view())).toBe(false);
    apply({ viewId: id, items: { 'stair.breakLine': { options: { shape: 'single' } } } });
    expect(stairSymbolLocal(view())).toBe(true);
    expect(stairSymbolEdit(ed.model.display, view(), 'break', 'zigzag')).toMatchObject({ viewId: id });
    expect(value('break')).toBe('single');
  });

  it(`${N}: zaškrtávátka přes podestu a popis v řezu`, () => {
    const { ed, view, apply } = setup();
    expect(stairSymbolChecks(ed.model.display, view())).toEqual({ landing: false, sectionLabel: true });
    expect(stairSymbolLocal(view())).toBe(false);
    apply({ viewId: view().id, items: { 'stair.sectionLabel': { visible: true } } });
    expect(stairSymbolLocal(view())).toBe(true);
    apply(stairSymbolCheckEdit(view(), 'landing', true));
    apply(stairSymbolCheckEdit(view(), 'sectionLabel', false));
    expect(stairSymbolChecks(ed.model.display, view())).toEqual({ landing: true, sectionLabel: false });
  });
});
