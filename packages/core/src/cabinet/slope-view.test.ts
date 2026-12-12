// Šikmina v pohledu na čelo (připomínka uživatele 2026-12-12): kreslí se skutečná silueta po seříznutí –
// nic nad rovinou šikminy, čárkované dílce za dvířky podle průmětu tělesa (ne obálky), úhlopříčky otevírání
// podle seříznutých dvířek; zaklopení šikminy není „dílec za dvířky“.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet, SlopeLow } from './types.ts';

const P = 'připomínka uživatele 2026-12-12 (šikmina v pohledu)';

function cab(low: SlopeLow) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1600, height: 2000, depth: 600, plinth: 80, doors: 2, shelves: 3 },
  });
  f.run('cabinet.setSlope', { cabinetId: id, low, angle: 45, height: 1700 });
  const c = f.model.cabinets?.[id as string] as Cabinet;
  const lines = (view: 'front' | 'section') =>
    drawCabinetEditorView(f.model, c.id, view).primitives.filter(
      (p): p is Extract<Primitive, { kind: 'line' }> => p.kind === 'line',
    );
  return { f, c, lines };
}

describe(P, () => {
  it(`${P}: šikmina z boku (nízko vlevo) – v pohledu zepředu nic nad šikminou, žádný čárkovaný čtverec`, () => {
    const { lines } = cab('left');
    const all = lines('front');
    const left = Math.min(...all.flatMap((p) => p.points.map((q) => q.x)));
    // Rovina šikminy na čele: z = 1700 + (u − levý kraj) (sklon 45°).
    const over = all.filter((p) => p.points.some((q) => q.y > 1700 + (q.x - left) + 1));
    expect(over.map((p) => p.source.role)).toEqual([]);
    // Zaklopení za seříznutými dvířky čárkovaně jen svým tvarem – pás podél šikminy, ne čtverec obálky.
    const cover = all.find((p) => p.source.role === 'skrytý dílec cover');
    if (cover) for (const q of cover.points) expect(q.y).toBeGreaterThan(1700 + (q.x - left) - 60);
  });

  it(`${P}: šikmina z boku (nízko vpravo) – zrcadlově nic nad šikminou`, () => {
    const { lines } = cab('right');
    const all = lines('front');
    const right = Math.max(...all.flatMap((p) => p.points.map((q) => q.x)));
    const over = all.filter((p) => p.points.some((q) => q.y > 1700 + (right - q.x) + 1));
    expect(over.map((p) => p.source.role)).toEqual([]);
  });

  it(`${P}: šikmina z čela (nízko vpředu) – úhlopříčky otevírání jen do výšky seříznutých dvířek`, () => {
    const { f, c, lines } = cab('front');
    const doorTop = Math.max(
      ...cabinetSolids(f.model, c)
        .filter((s) => c.boards.find((b) => b.id === s.boardId)?.role === 'door')
        .flatMap((s) => s.faces.flat().map((q) => q.z)),
    );
    expect(doorTop).toBeLessThan(2000);
    const marks = lines('front').filter((p) => p.source.role.startsWith('otevírání'));
    expect(marks.length).toBe(2);
    for (const p of marks) for (const q of p.points) expect(q.y).toBeLessThanOrEqual(doorTop + 0.5);
  });

  it(`${P}: šikmina z boku – úhlopříčky z rohů u pantů seříznutých dvířek (levé křídlo nahoře 1700)`, () => {
    const { lines } = cab('left');
    const all = lines('front');
    const left = Math.min(...all.flatMap((p) => p.points.map((q) => q.x)));
    const mark = all.find((p) => p.source.role.startsWith('otevírání') && p.points[0]!.x === left)!;
    expect(Math.max(...mark.points.map((q) => q.y))).toBeCloseTo(1700, 0);
  });
});
