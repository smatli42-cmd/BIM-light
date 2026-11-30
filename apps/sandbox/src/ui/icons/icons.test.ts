// Testy pravidel stylu ikon (koncepce rozhraní, část 6): mřížka 24 × 24 s okrajem 2, povolené tvary,
// žádná duplicita, každá ikona v katalogu, nástroje palety a lišty příkazů mají ikonu z katalogu.
import { describe, expect, it } from 'vitest';
import { EDITS, PALETTE } from '../layout/tool-defs.ts';
import { ICON_CATALOG, iconSource } from './catalog.ts';
import { ICON_GRID, iconStroke } from './Icon.tsx';
import { ICONS, type IconName } from './paths.ts';
import { ICON_PROPOSALS } from './variants.ts';

type Box = [number, number, number, number];
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Koncové body cesty SVG (bez kontrolních bodů a vydutí oblouků) – stačí na kontrolu okraje. */
function pathPoints(d: string): [number, number][] {
  const pts: [number, number][] = [];
  let x = 0;
  let y = 0;
  for (const [, cmd, rest] of d.matchAll(/([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g)) {
    const up = cmd!.toUpperCase();
    const n = ARGS[up]!;
    const nums = (rest!.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);
    if (n === 0) continue;
    if (nums.length === 0 || nums.length % n !== 0) throw new Error(`špatná cesta „${d}“`);
    const rel = cmd !== up;
    for (let i = 0; i < nums.length; i += n) {
      const a = nums.slice(i, i + n);
      if (up === 'H') x = (rel ? x : 0) + a[0]!;
      else if (up === 'V') y = (rel ? y : 0) + a[0]!;
      else [x, y] = [(rel ? x : 0) + a[n - 2]!, (rel ? y : 0) + a[n - 1]!];
      pts.push([x, y]);
    }
  }
  return pts;
}

function shapeBox(d: string): Box {
  const nums = d.slice(2).split(',').map(Number);
  if (d.startsWith('c:')) {
    const [cx, cy, r] = nums as [number, number, number];
    return [cx - r, cy - r, cx + r, cy + r];
  }
  if (d.startsWith('r:')) {
    const [x, y, w, h] = nums as [number, number, number, number];
    return [x, y, x + w, y + h];
  }
  const pts = pathPoints(d);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const MARGIN = 2;
const EPS = 0.05;
function outside(shapes: readonly string[]): string[] {
  return shapes.filter((d) => {
    const [x0, y0, x1, y1] = shapeBox(d);
    return (
      x0 < MARGIN - EPS || y0 < MARGIN - EPS || x1 > ICON_GRID - MARGIN + EPS || y1 > ICON_GRID - MARGIN + EPS
    );
  });
}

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
});
