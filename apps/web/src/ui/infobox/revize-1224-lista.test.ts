// Revize 2026-12-24: spodní lišta, záložky, kontrola a víc vybraných schodišť – změna jde tomu, co je vidět
// (docs/revize/2026-12-24-rozhrani.md, RR-18, 65, 71, 73, 84, 95).
import { symbolLibrary, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickIssue } from '../../session/check-issues.ts';
import { libraryUi, setLibraryUi } from '../../session/library-state.ts';
import { openSection } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { sampleSession, sectionNamed } from '../../testing/section-driver.ts';
import { focus3D, show3D } from '../../view3d/state.ts';
import { comboLabel, hideSelectedLayers, invertLayers, lastIsLayerChange } from '../bottom/layer-actions.ts';
import { TAB_KINDS } from '../layout/tab-groups.ts';
import { shownSymbols } from '../library/SymbolsTab.tsx';
import { stairSetter } from '../stair/StairInfo.tsx';

const G = 'koncepce rozhraní 2 G';

describe('revize rozhraní 2026-12-24: lišta a záložky', () => {
  it(`${G}: rychlé volby vrstev v okně řezu mění řez, ne skrytý půdorys (RR-65)`, () => {
    const s = sampleSession('rezy-uchopy');
    const sec = sectionNamed(s.model, 'Řez A');
    openSection(s, sec.id);
    const plan = s.model.views;
    s.selection.only('wallIds', [Object.values(s.model.elements).find((e) => e.category === 'wall')!.id]);
    hideSelectedLayers(s, false);
    expect(s.model.views).toBe(plan);
    expect(Object.keys(s.model.sections[sec.id]!.local.layerStates ?? {})).toHaveLength(1);
    expect(comboLabel(s)).toContain('(upraveno)');
    expect(lastIsLayerChange(s)).toBe(true);
    invertLayers(s);
    expect(s.model.views).toBe(plan);
  });

  it(`${G}: ve 3D okně mění rychlé volby vrstvy 3D pohledu (RR-65)`, () => {
    const s = sampleSession('rezy-uchopy');
    show3D(s, false);
    focus3D(s);
    const [plan, views3d] = [s.model.views, s.model.views3d];
    invertLayers(s);
    expect(s.model.views).toBe(plan);
    expect(s.model.views3d).not.toBe(views3d);
    expect(lastIsLayerChange(s)).toBe(true);
  });

  it('revize rozhraní R2: nabídka „+N“ zná každý druh záložky (RR-71)', () => {
    expect(TAB_KINDS.flatMap(([, kinds]) => kinds)).toContain('itemTemplate');
  });

  it('maketa-znacky-2d: po smazání vybrané kategorie ukáže knihovna celý oddíl (RR-73)', () => {
    const s = new Session();
    const r = s.run('symbolCategory.create', { name: 'Zkouška', kind: 'paper' });
    const id = r.ok ? (r.created[0] as Id) : '';
    setLibraryUi(s, { kind: 'paper', category: id, source: 'all' });
    s.run('block.create', { purpose: 'symbol', units: 'paper' });
    s.run('symbolCategory.delete', { categoryId: id });
    const count = symbolLibrary(s.model).symbols.filter((x) => x.kind === 'paper').length;
    expect(count).toBeGreaterThan(0);
    expect(shownSymbols(s, libraryUi(s))).toHaveLength(count);
  });

  it('navrh-kontrola: varování bez prvku k vybrání výběr nezruší, pracovní deska jde vybrat (RR-18)', () => {
    const s = sampleSession('kuchyn');
    const top = Object.keys(s.model.worktops)[0]!;
    pickIssue(s, [top]);
    expect(s.selection.ids()).toEqual([top]);
    pickIssue(s, ['nic']);
    expect(s.selection.ids()).toEqual([top]);
  });

  it('základ 6: změna platí všem vybraným schodištím a vrátí ji jeden krok Zpět (RR-84)', () => {
    const s = new Session();
    for (const x of [0, 3000])
      s.run('stair.createPreset', {
        storeyId: s.storeyId,
        shape: 'straight',
        origin: { x, y: 0 },
        width: 1000,
      });
    const stairs = Object.values(s.model.stairs);
    expect(stairs).toHaveLength(2);
    const widths = () => stairs.map((x) => s.model.stairs[x.id]!.width);
    const before = widths();
    stairSetter(s, stairs)('width', 1130);
    expect(widths()).toEqual([1130, 1130]);
    s.undo();
    expect(widths()).toEqual(before);
  });
});
