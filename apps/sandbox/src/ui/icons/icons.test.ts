// Testy pravidel stylu ikon (koncepce rozhraní, část 6): mřížka 24 × 24 s okrajem 2, povolené tvary,
// žádná duplicita, každá ikona v katalogu, nástroje palety a lišty příkazů mají ikonu z katalogu.
import { describe, expect, it } from 'vitest';
import { EDITS, PALETTE } from '../layout/tool-defs.ts';
import { ICON_CATALOG, iconSource } from './catalog.ts';
import { ICON_GRID, iconStroke } from './Icon.tsx';
import { ICONS, type IconName } from './paths.ts';
import { ICON_PROPOSALS } from './variants.ts';
import { ICON_DRAFTS } from './drafts.ts';
import { outsideGrid } from './icon-check.ts';

const outside = outsideGrid;

const names = Object.keys(ICONS) as IconName[];
const key = (shapes: readonly string[]) => JSON.stringify([...shapes].sort());

describe('koncepce rozhraní 6 – pravidla stylu ikon', () => {
  it('koncepce rozhraní 6: mřížka 24 × 24, tah 1,5 (malé ikony 2)', () => {
    expect(ICON_GRID).toBe(24);
    expect(iconStroke(20)).toBe(1.5);
    expect(iconStroke(24)).toBe(1.5);
    expect(iconStroke(16)).toBe(2);
  });

  it('koncepce rozhraní 6: každá ikona leží v mřížce s ochranným okrajem 2', () => {
    const bad = names.flatMap((n) => outside(ICONS[n]).map((d) => `${n}: ${d}`));
    expect(bad).toEqual([]);
  });

  it('koncepce rozhraní 6: jen povolené tvary (path, kruh, obdélník) a neprázdné ikony', () => {
    for (const n of names) {
      expect(ICONS[n].length, n).toBeGreaterThan(0);
      for (const d of ICONS[n]) expect(d, n).toMatch(/^(c:[\d.,]+|r:[\d.,]+|[Mm][^:]+)$/);
    }
  });

  it('koncepce rozhraní 6: žádné dvě ikony nemají stejný tvar', () => {
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const n of names) {
      const k = key(ICONS[n]);
      if (seen.has(k)) dup.push(`${seen.get(k)} = ${n}`);
      seen.set(k, n);
    }
    expect(dup).toEqual([]);
  });

  it('koncepce rozhraní 6: každá ikona je v katalogu se skupinou a místem použití', () => {
    for (const n of names) {
      const [group, where] = ICON_CATALOG[n];
      expect(group, n).toBeTruthy();
      expect(where.length, n).toBeGreaterThan(3);
    }
    expect(Object.keys(ICON_CATALOG).sort()).toEqual([...names].sort());
  });

  it('koncepce rozhraní 6: nástroj palety C a úprava lišty B má ikonu z katalogu ve správné skupině', () => {
    for (const d of PALETTE.flat()) expect(['prvky', 'upravy'], d.tool).toContain(ICON_CATALOG[d.icon][0]);
    for (const d of EDITS.flat()) expect(ICON_CATALOG[d.icon][0], d.tool).toBe('upravy');
  });

  it('koncepce rozhraní 6: obecné akce jsou z Lucide, BIM nástroje vlastní', () => {
    for (const n of [
      'undo',
      'redo',
      'search',
      'copy',
      'move',
      'rotate',
      'mirror',
      'zoom-in',
      'eye',
      'lock',
    ] as const)
      expect(iconSource(n), n).toBe('Lucide');
    for (const d of PALETTE.flat().filter((d) => ICON_CATALOG[d.icon][0] === 'prvky'))
      expect(iconSource(d.icon), d.icon).toBe('vlastní');
  });

  it('koncepce rozhraní 6: návrhy variant BIM ikon dodrží mřížku a liší se od sady', () => {
    const existing = new Set(names.map((n) => key(ICONS[n])));
    for (const p of ICON_PROPOSALS) {
      expect(p.variants.length, p.icon).toBeGreaterThanOrEqual(2);
      for (const v of p.variants) {
        expect(outside(v.shapes), `${p.icon} ${v.key}`).toEqual([]);
        expect(existing.has(key(v.shapes)), `${p.icon} ${v.key}`).toBe(false);
      }
    }
  });

  it('volba uživatele 2026-12-01: návrh k odsouhlasení – N1 až N3 v mřížce, různé a jiné než dnešní ikony', () => {
    const existing = new Set(names.map((n) => key(ICONS[n])));
    for (const d of ICON_DRAFTS) {
      expect(
        d.variants.map((v) => v.key),
        d.icon,
      ).toEqual(['N1', 'N2', 'N3']);
      expect(new Set(d.variants.map((v) => key(v.shapes))).size, d.icon).toBe(3);
      for (const v of d.variants) {
        expect(outside(v.shapes), `${d.icon} ${v.key}`).toEqual([]);
        expect(existing.has(key(v.shapes)), `${d.icon} ${v.key}`).toBe(false);
      }
    }
  });
});
