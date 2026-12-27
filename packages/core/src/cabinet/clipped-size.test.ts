// Průchod nábytkem 3 (schválené návrhy 2026-12-27): výpis dílců seříznutých šikminou uvádí hrubý přířez i čistou
// míru; různě seříznuté dílce mají vlastní řádek.
import { expect, it } from 'vitest';
import { buildSample, findSample } from '../samples/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { cabinetParts } from './parts.ts';
import type { Cabinet } from './types.ts';

const P = 'průchod nábytkem 3 / čistá míra';

it(`${P}: skříň pod šikminou má u seříznutých dílců přířez i míru po seříznutí`, () => {
  const m = buildSample(findSample('nabytek')!, sequentialIds());
  const c = Object.values(m.cabinets).find((x) => x.mark === 'A12') as Cabinet;
  const rows = cabinetParts(m, c);
  const cut = rows.filter((r) => r.clipped && r.role !== 'cover');
  // Boky mají šikmou horní hranu, záda a dvířka jsou jen nižší, strop celý zmizel.
  expect(cut.map((r) => [r.name, `${r.length} × ${r.width}`, r.note])).toEqual([
    ['korpus', '582 × 2200', 'po seříznutí 582 × 2037/1548 mm'],
    ['strop', '1564 × 564', 'celý nad šikminou'],
    ['záda', '1564 × 2120', 'po seříznutí 1564 × 1484 mm'],
    ['police 4', '1564 × 544', 'po seříznutí 1564 × 307 mm'],
    ['dvířka', '798.5 × 2120', 'po seříznutí 799 × 1995 mm'],
  ]);
  expect(rows.filter((r) => !r.clipped).every((r) => !r.note.includes('seříznutí'))).toBe(true);
  expect(rows.filter((r) => r.role !== 'cover').reduce((n, r) => n + r.boardIds.length, 0)).toBe(
    c.boards.length,
  );
});
