// Rozcestník info boxu je jedna tabulka „klíč výběru → panel a nadpis“ (revize 59-3): každý klíč z registru
// má řádek, pořadí panelů a nadpisy při výběru jednoho i více druhů zůstaly.
import { PICK_KEYS, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { NOT_PICKED } from '../../session/selection.ts';
import { Session } from '../../session/session.ts';
import { INFO_ROWS, SELECTION_PANELS, selectionHeading } from './selection-panels.tsx';

const pt = (x: number, y: number) => ({ x, y });

function make(s: Session, name: string, params: unknown): Id[] {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created as Id[];
}

describe('revize 59-3: rozcestník info boxu podle klíčů výběru', () => {
  it('revize 59-3: každý klíč výběru má řádek; bez panelu jsou jen druhy, které rozhraní nevybírá (teď žádné)', () => {
    for (const key of PICK_KEYS) {
      expect(INFO_ROWS[key], key).toBeTruthy();
      expect(INFO_ROWS[key].Panel === null, key).toBe(NOT_PICKED.includes(key));
    }
    expect(Object.keys(INFO_ROWS).sort()).toEqual([...PICK_KEYS].sort());
  });

  it('revize 59-3: pořadí panelů při výběru více druhů je pořadí řádků tabulky (jako dřív)', () => {
    expect(SELECTION_PANELS.map((p) => p.name)).toEqual([
      'WallsPanel',
      'OpeningPanel',
      'SelectedSlabOpenings',
      'SelectedRoomsInfo',
      'SelectedSectionsInfo',
      'LevelsPanel',
      'RoofsPanel',
      'SelectedBeamsInfo',
      'StairsPanel',
      'RailingsPanel',
      'CabinetsPanel',
      'ItemsPanel',
      'WorktopsPanel',
      'DraftSelection',
      'SlabsPanel',
      'CeilingsPanel',
      'SelectedBeamBoxesInfo',
      'FootingsPanel',
      'DimsPanel',
      'ElectroPanel',
      'SelectedDrainsInfo',
      'SymbolsPanel',
    ]);
  });

  it('revize 59-3: nadpis – jeden druh má svůj název a počet, více druhů „Výběr“', () => {
    const s = new Session();
    expect(selectionHeading(s)).toBeNull();
    s.selection.only('wallIds', ['w1']);
    expect(selectionHeading(s)).toEqual({ title: 'Stěna', sub: 'Označené: 1' });
    s.selection.only('wallIds', ['w1', 'w2']);
    expect(selectionHeading(s)).toEqual({ title: 'Stěny', sub: 'Označené: 2' });
    s.selection.only('stairIds', ['s1']);
    expect(selectionHeading(s)).toEqual({ title: 'Schodiště', sub: 'vybráno: 1' });
    s.selection.only('slabIds', ['d1', 'd2']);
    expect(selectionHeading(s)).toEqual({ title: 'Desky', sub: 'vybráno: 2' });
    s.selection.setKinds({ wallIds: ['w1'], stairIds: ['s1'], railingIds: ['z1'] });
    expect(selectionHeading(s)).toEqual({ title: 'Výběr', sub: 'vybráno: 3' });
    // 2D kresba se do nadpisu dřív nepočítala („nic nevybráno“); teď má řádek jako každý druh.
    s.selection.only('draftIds', ['c1']);
    expect(selectionHeading(s)).toEqual({ title: '2D kresba', sub: 'vybráno: 1' });
    s.selection.setKinds({ wallIds: ['w1'], draftIds: ['c1'] });
    expect(selectionHeading(s)).toEqual({ title: 'Výběr', sub: 'vybráno: 2' });
  });

  it('revize 59-3: otvor se jmenuje podle výplně; výškové kóty řezu a půdorysu sdílejí jeden řádek', () => {
    const s = new Session();
    const storeyId = s.storeyId;
    const path = { kind: 'line', start: pt(0, 0), end: pt(9000, 0) };
    const [wall] = make(s, 'wall.create', { storeyId, typeId: s.wallTypeId, path });
    const [opening] = make(s, 'opening.create', {
      wallId: wall,
      offset: 1000,
      width: 900,
      height: 2100,
      sill: 0,
    });
    const [plan] = make(s, 'planLevelDim.create', { storeyId, point: pt(3000, 3000) });
    const [section] = make(s, 'section.create', { start: pt(-1000, 2000), end: pt(10000, 2000) });
    const ref = { kind: 'storey', storeyId };
    const [level] = make(s, 'levelDim.create', { sectionId: section, ref, at: 2000 });
    s.selection.only('openingIds', [opening as Id]);
    expect(selectionHeading(s)).toEqual({ title: 'Otvor', sub: 'vybráno: 1' });
    s.selection.only('planLevelDimIds', [plan as Id]);
    expect(selectionHeading(s)?.title).toBe('Výšková kóta');
    s.selection.setKinds({ planLevelDimIds: [plan as Id], levelDimIds: [level as Id] });
    expect(selectionHeading(s)).toEqual({ title: 'Výškové kóty', sub: 'vybráno: 2' });
    expect(INFO_ROWS.levelDimIds).toBe(INFO_ROWS.planLevelDimIds);
  });
});
