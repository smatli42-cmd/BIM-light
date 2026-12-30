// Čistá míra dílce seříznutého šikminou (průchod nábytkem 3): obrys zbylého kusu v rovině dílce. Přířez ve výpisu
// zůstává obdélník před řezem; čistá míra jde do poznámky, u šikmé hrany delší / kratší strana.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { cabinetFrame, toLocal } from './frame.ts';
import { cabinetSolids, type CabinetCut } from './solids.ts';
import type { Board, Cabinet } from './types.ts';

const EPS = 0.5;

/** Celé mm; přesná půlka jde vždy nahoru, i když ji natočení skříně o zlomek zmenší (stejné dílce = jeden řádek). */
const whole = (v: number) => Math.round(v + 1e-3);

/** Bod soustavy skříně v rovině dílce (u po délce, v po šířce). */
const PLANE = {
  front: (x: number, _y: number, z: number): Vec2 => ({ x, y: z }),
  side: (_x: number, y: number, z: number): Vec2 => ({ x: y, y: z }),
  flat: (x: number, y: number): Vec2 => ({ x, y }),
} as const;

/** Rozměr po ose: celý, a když je protější strana kratší, „delší/kratší“. */
function along(pts: readonly Vec2[], u: 'x' | 'y'): string {
  const v = u === 'x' ? 'y' : 'x';
  const span = (list: readonly Vec2[]) =>
    Math.max(...list.map((p) => p[u])) - Math.min(...list.map((p) => p[u]));
  const ends = [Math.min(...pts.map((p) => p[v])), Math.max(...pts.map((p) => p[v]))];
  const short = Math.min(...ends.map((e) => span(pts.filter((p) => Math.abs(p[v] - e) < EPS))));
  const [long, less] = [whole(span(pts)), whole(short)];
  // Špička (kratší strana 0) nic neříká, šikmou hranu popíše druhý rozměr.
  return less < 1 || long - less < 1 ? `${long}` : `${long}/${less}`;
}

/** Poznámka „po seříznutí 2000/1500 × 550 mm“ podle dílce. */
export function clippedSizes(m: Model, c: Cabinet, ids: ReadonlySet<string>, cut: CabinetCut) {
  const out = new Map<string, string>();
  if (!ids.size) return out;
  const f = cabinetFrame(m, c);
  const boards = new Map<string, Board>(c.boards.map((b) => [b.id, b]));
  const pts = new Map<string, Vec2[]>();
  for (const s of cabinetSolids(m, c, cut)) {
    const b = ids.has(s.boardId) ? boards.get(s.boardId) : undefined;
    if (!b) continue;
    const own = s.faces.flat().map((q) => {
      const p = toLocal(f, q);
      return PLANE[b.orientation](p.x, p.y, q.z - f.z0);
    });
    pts.set(b.id, [...(pts.get(b.id) ?? []), ...own]);
  }
  for (const id of ids) out.set(id, 'celý nad šikminou');
  for (const [id, list] of pts) out.set(id, `po seříznutí ${along(list, 'x')} × ${along(list, 'y')} mm`);
  return out;
}
