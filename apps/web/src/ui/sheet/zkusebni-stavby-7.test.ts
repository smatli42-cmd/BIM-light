// Zkušební stavby 7 (docs/revize/2026-12-29-zkusebni-stavby.md): dva výkresy elektro z Organizátoru.
import { describe, expect, it } from 'vitest';
import { pageHint } from '../../session/page-hint.ts';
import { openSchedule, openSheet } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { longModel } from '../../testing/long-model.ts';
import { must } from '../../testing/tiny-dom.ts';
import { openOrganizer } from './organizer-actions.ts';
import { activeSheet, attachSheet, type SheetSurface } from './sheet-surface.ts';
import { pickedSources, pickStore, placeMany } from './organizer-picks.ts';

const setup = () => {
  const s = new Session(longModel());
  const r = s.run('sheet.create', {});
  return { s, sheetId: must(r.ok ? r.created[0] : undefined) };
};

describe('zkušební stavby 7-3: spodní lišta nad výkresem a výkazem', () => {
  it('neradí klikat na stěnu; prázdný výkres řekne, odkud pohled umístit', () => {
    const { s, sheetId } = setup();
    expect(pageHint(s)).toBeNull();
    openSheet(s, sheetId);
    expect(pageHint(s)).toMatch(/^Prázdný výkres/);
    const id = must(Object.keys(s.model.storeys)[0]);
    s.run('organizer.placeViews', { sources: [{ kind: 'storey', id }], sheetId });
    expect(pageHint(s)).toMatch(/^Klik vybere kresbu/);
    openSchedule(s, must(Object.keys(s.model.schedules)[0]));
    expect(pageHint(s)).toMatch(/^Řádky výkazu/);
  });
});

describe('zkušební stavby 7-4: Organizátor po umístění', () => {
  it('výběr skončí, takže na další výkres nejde totéž znovu; výkres zůstane vybraný', () => {
    const { s, sheetId } = setup();
    openOrganizer(s);
    pickStore(s, 'project').set(new Set([must(Object.keys(s.model.storeys)[0])]));
    placeMany(s, pickedSources(s), { sheetId });
    expect(s.model.sheets[sheetId]?.drawings).toHaveLength(1);
    expect(pickedSources(s)).toEqual([]);
  });
});

describe('zkušební stavby 7-7: přiblížení ve spodní liště', () => {
  it('odchod z výkresu lištu překreslí hned, nečeká na pohyb myši', () => {
    const { s } = setup();
    const off = attachSheet(s, s.active, {} as SheetSurface);
    const seen: boolean[] = [];
    s.subscribe(() => seen.push(activeSheet(s) === null));
    off();
    expect(seen).toEqual([true]);
  });
});
