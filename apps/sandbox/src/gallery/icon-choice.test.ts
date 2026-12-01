// Testy volby ikon v galerii (připomínka uživatele 2026-12-01): kontrola vloženého SVG podle pravidel stylu,
// uložení volby v prohlížeči a souhrn ke zkopírování.
import { describe, expect, it } from 'vitest';
import { svgToShapes } from '../ui/icons/icon-check.ts';
import { readStored, writeStored, type KeyValueStore } from '../platform/stored.ts';
import { choiceSummary } from './choice-summary.ts';
import { EMPTY_CHOICE, ICON_CHOICE_STORED, withEntry } from './icon-choice.ts';

const GOOD =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 8h18v8H3z"/><circle cx="12" cy="12" r="2"/></svg>';

function memory(): KeyValueStore {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

describe('připomínka uživatele 2026-12-01 / galerie ikon – vlastní SVG', () => {
  it('koncepce rozhraní 6a: SVG podle pravidel se převezme bez upozornění', () => {
    const r = svgToShapes(GOOD);
    expect(r.shapes).toEqual(['M3 8h18v8H3z', 'c:12,12,2']);
    expect(r.warnings).toEqual([]);
  });

  it('koncepce rozhraní 6a: upozorní na mřížku, výplň, barvu a okraj; text a skript nepřevezme', () => {
    const r = svgToShapes(
      '<svg viewBox="0 0 48 48"><rect x="0" y="0" width="48" height="48" fill="#f00" stroke="red"/><line x1="1" y1="1" x2="40" y2="40"/><script>x</script><text>A</text></svg>',
    );
    expect(r.shapes).toEqual(['r:0,0,48,48,0', 'M1 1L40 40']);
    const all = r.warnings.join(' | ');
    for (const w of ['viewBox', 'výplň', 'currentColor', 'okraje 2', '<script>', '<text>'])
      expect(all).toContain(w);
  });

  it('koncepce rozhraní 6a: polyline, polygon a elipsa se převedou na cesty', () => {
    const r = svgToShapes(
      '<svg viewBox="0 0 24 24"><polyline points="4 4 20 4 20 20"/><polygon points="4,8 8,8 8,12"/><ellipse cx="12" cy="12" rx="4" ry="2"/></svg>',
    );
    expect(r.shapes[0]).toBe('M4 4L20 4L20 20');
    expect(r.shapes[1]).toBe('M4 8L8 8L8 12Z');
    expect(r.shapes[2]).toMatch(/^M8 12a4 2/);
  });

  it('bez značky svg nebo bez čar = upozornění a prázdná ikona', () => {
    expect(svgToShapes('ahoj').warnings).toEqual(['chybí značka <svg>']);
    expect(svgToShapes('<svg viewBox="0 0 24 24"></svg>').warnings).toContain(
      'žádná čára – ikona je prázdná',
    );
  });
});

describe('připomínka uživatele 2026-12-01 / galerie ikon – volba a souhrn', () => {
  it('volba se uloží a přečte v prohlížeči (základ 35a), nesmysl = prázdná volba', () => {
    const store = memory();
    const c = withEntry(EMPTY_CHOICE, 'picks', 'slab', 'A');
    writeStored(ICON_CHOICE_STORED, c, store);
    expect(readStored(ICON_CHOICE_STORED, store).picks).toEqual({ slab: 'A' });
    store.setItem(ICON_CHOICE_STORED.key, '{"v":1,"data":[1,2]}');
    expect(readStored(ICON_CHOICE_STORED, store)).toEqual(EMPTY_CHOICE);
  });

  it('opětovná volba prázdným textem položku smaže', () => {
    const c = withEntry(withEntry(EMPTY_CHOICE, 'picks', 'beam', 'B'), 'picks', 'beam', '');
    expect(c.picks).toEqual({});
  });

  it('oprava 2026-12-01: uložená volba verze 1 se načte i s výběrem a poznámkami (nic se neztratí)', () => {
    const store = memory();
    const v1 = { picks: { wall: 'N2', slab: 'dnes' }, custom: {}, notes: { dormer: 'zvetsit vikyr' } };
    store.setItem(ICON_CHOICE_STORED.key, JSON.stringify({ v: 1, data: v1 }));
    expect(readStored(ICON_CHOICE_STORED, store)).toEqual({ ...v1, draftNotes: {} });
  });

  it('oprava 2026-12-01: souhrn ukazuje výběr z Návrhu u každé ikony (bez kliku N1) i s tvarem SVG', () => {
    let c = withEntry(EMPTY_CHOICE, 'picks', 'wall', 'N2');
    c = withEntry(c, 'picks', 'section', 'dnes');
    c = withEntry(c, 'picks', 'beam', 'C'); // výběr z 1. kola = N1 návrhu
    c = withEntry(c, 'picks', 'slab', 'dnes');
    const t = choiceSummary(c);
    const lines = t.split('\n');
    expect(lines[0]).toBe('Moje volba ikon – návrh k odsouhlasení:');
    expect(lines[1]).toBe('- Stěna: N2 (řidší šrafa)');
    expect(t).toContain('- Okno: N1 (rám dělený křížem) – bez kliku');
    expect(t).toContain('- Řez: dnes (dnešní ikona)');
    expect(t).toContain('- Trám (krov): N1 (C – vazba) – bez kliku');
    expect(t).toContain('Ostatní ikony: Deska dnes');
    expect(t).toContain(
      '- Stěna N2: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 8h18v8H3z"/><path d="M6 16l8-8"/><path d="M13 16l8-8"/></svg>',
    );
  });

  it('oprava 2026-12-01: poznámky k návrhu zvlášť, poznámky 1. kola jako „Starší poznámky (zapracováno)“', () => {
    let c = withEntry(EMPTY_CHOICE, 'notes', 'dormer', 'zvetsit vikyr');
    c = withEntry(c, 'draftNotes', 'roof', 'tenčí dvojitá čára');
    c = withEntry(withEntry(c, 'custom', 'door', GOOD), 'picks', 'door', 'vlastni');
    const t = choiceSummary(c);
    const draft = t.indexOf('Poznámky k návrhu:');
    const old = t.indexOf('Starší poznámky (zapracováno):');
    expect(draft).toBeGreaterThan(0);
    expect(old).toBeGreaterThan(draft);
    expect(t.slice(draft, old)).toContain('- Střecha: tenčí dvojitá čára');
    expect(t.slice(old)).toContain('- Vikýř: zvetsit vikyr');
    expect(t).toContain('Ostatní ikony: Dveře vlastní');
    expect(t).toContain(`- Dveře vlastní: ${GOOD}`);
  });
});
