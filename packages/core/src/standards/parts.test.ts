// Úplnost seznamu částí převzetí nastavení: nová část modelu nebo nové pole nastavení zobrazení se musí zařadit
// (část, obecné nastavení, nebo výjimka s důvodem) – jinak by ji Převzít nastavení tiše vynechalo.
import { describe, expect, it } from 'vitest';
import { RECORD_PARTS } from '../integrity/names.ts';
import { ITEM_PARTS } from '../rules/items.ts';
import { GLOBAL_ITEMS } from './globals.ts';
import { NOT_STANDARDS, STANDARDS_PARTS, STANDARDS_SLOTS } from './parts.ts';
import { project } from './testing.ts';

describe('navrh-sablony-pohledy / část 5.1: části nastavení', () => {
  it('navrh-sablony-pohledy / část 5.1: každá část modelu s definicemi je buď částí převzetí, nebo vyjmenovaná výjimka', () => {
    const defs = RECORD_PARTS.filter((p) => !ITEM_PARTS.includes(p));
    const listed = [...STANDARDS_SLOTS.filter((s) => !s.startsWith('display.')), ...NOT_STANDARDS];
    expect([...listed].sort()).toEqual([...defs].sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('navrh-sablony-pohledy / část 5.1: každé pole nastavení zobrazení je část se záznamy nebo obecné nastavení', () => {
    const display = { ...project(1).model.display, farArea: {}, labelTypes: {}, labelDefaults: {} };
    const slots = STANDARDS_SLOTS.filter((s) => s.startsWith('display.')).map((s) => s.slice(8));
    const globals = GLOBAL_ITEMS.map((g) => g.key);
    const known = new Set(['schemaVersion', ...slots, ...globals]);
    expect(Object.keys(display).filter((k) => !known.has(k))).toEqual([]);
  });

  it('navrh-sablony-pohledy / část 5.1: klíče částí jsou jedinečné a každá má popisek a výchozí režim', () => {
    const keys = STANDARDS_PARTS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of STANDARDS_PARTS) expect(p.label.length, p.key).toBeGreaterThan(2);
    // Přepsání typu, skladby nebo materiálu mění prvky: výchozí je „jen nové“.
    for (const p of STANDARDS_PARTS.filter((x) => x.group === 'types'))
      expect(p.defaultMode, p.key).toBe('new-only');
  });
});
