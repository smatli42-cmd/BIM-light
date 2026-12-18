// Zaoblená svislá bočnice pultu (mezery recepce 3, bod 5): obrys dílce platí i pro svislý dílec – roh
// bočnice R60 u niky je obrys v rovině bočnice (x po hloubce, y po výšce), stejně jako tvar vodorovné desky.
import { expect, it } from 'vitest';
import { findCommands } from '../ai-session/command-tools.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / mezery recepce 3, bod 5';

it(`${P}: svislá bočnice s obloukem R60 v horním předním rohu – 3D má oblouk, výpis „tvar dle výkresu“`, () => {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 1200, height: 750, depth: 600 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const side = c().boards.find((b) => b.orientation === 'side')!;
  const [L, W, r] = [side.length, side.width, 60];
  const k = Math.tan(Math.PI / 8); // čtvrtkruh
  f.run('cabinet.setBoardOutline', {
    cabinetId: id,
    boardId: side.id,
    contour: {
      points: [
        { x: 0, y: 0 },
        { x: L, y: 0 },
        { x: L, y: W - r },
        { x: L - r, y: W },
        { x: 0, y: W },
      ],
      bulges: [0, 0, k, 0, 0],
    },
  });
  const after = c().boards.find((b) => b.id === side.id)!;
  expect(after.outline?.bulges.some((b) => b !== 0)).toBe(true);
  const solid = cabinetSolids(f.model, c()).find((s) => s.key === `board:${side.id}`)!;
  const pts = solid.faces.flat();
  // Oblouk: body, které nejsou na žádné hraně obalového kvádru bočnice.
  const ys = pts.map((p) => p.y);
  const zs = pts.map((p) => p.z);
  const [y0, y1, z0, z1] = [Math.min(...ys), Math.max(...ys), Math.min(...zs), Math.max(...zs)];
  const inner = pts.filter((p) => p.y > y0 + 1 && p.y < y1 - 1 && p.z > z0 + 1 && p.z < z1 - 1);
  expect(inner.length).toBeGreaterThan(0);
  const row = cabinetParts(f.model, c()).find((p) => p.boardIds.includes(side.id))!;
  expect(JSON.stringify(row)).toContain('tvar dle výkresu');
});

it(`${P}: „zaoblená bočnice“ najde cabinet.setBoardOutline`, () => {
  const registry = createCoreRegistry();
  for (const query of ['zaoblená bočnice', 'zaoblit roh bočnice']) {
    const r = findCommands(registry, { query }) as { results: { name: string }[] };
    expect(
      r.results.slice(0, 3).map((x) => x.name),
      query,
    ).toContain('cabinet.setBoardOutline');
  }
});
