// Výběr rámečkem v půdorysu i na papíře (pravidla-interakce: Výběr; připomínka uživatele 2026-12-13):
// bez klávesy nahradí, Shift přidá, Ctrl odebere; klik do prázdna bez klávesy výběr zruší.
import { describe, expect, it } from 'vitest';
import { Selection } from '../../../session/selection.ts';
import { applyBoxPick, boxOpOf } from './box-op.ts';

const T = 'pravidla-interakce / Výběr, připomínka uživatele 2026-12-13';

describe('výběr rámečkem – Shift přidá, Ctrl odebere', () => {
  it(`${T}: klávesy při stisku určí operaci (Ctrl má přednost)`, () => {
    expect([boxOpOf(false, false), boxOpOf(true, false), boxOpOf(false, true), boxOpOf(true, true)]).toEqual([
      'replace',
      'add',
      'remove',
      'remove',
    ]);
  });

  it(`${T}: nahradí, přidá, odebere; klik do prázdna bez klávesy zruší, se Shiftem nechá`, () => {
    const sel = new Selection();
    applyBoxPick(sel, { wallIds: ['w1'], draftIds: ['d1'] }, 'replace');
    applyBoxPick(sel, { draftIds: ['d2'] }, 'add');
    expect([...sel.drafts].sort()).toEqual(['d1', 'd2']);
    applyBoxPick(sel, { draftIds: ['d1'], wallIds: ['w1'] }, 'remove');
    expect([sel.drafts, sel.walls]).toEqual([['d2'], []]);
    applyBoxPick(sel, null, 'add');
    expect(sel.drafts).toEqual(['d2']);
    applyBoxPick(sel, null, 'replace');
    expect(sel.drafts).toEqual([]);
  });
});
