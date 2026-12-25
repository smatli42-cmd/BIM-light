// Ruční desky vnitřku skříně (menu nábytku): krátká příčka pod polici, police v části šířky, volná deska a deska
// k ručně přidané desce. Přihrádky nedělí – jsou to samostatné dílce, které se pak posouvají a natahují.
import { boxRange } from './dim-anchors.ts';
import { boardOfBox, boxAtFace } from './face-tool.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { barThickness, edgeInside, type LaidSpace } from './inside-split.ts';
import { SHORT_BOARD, type InsidePoint } from './inside-types.ts';
import { ROLE_NAMES, roleThickness } from './roles.ts';
import { slideZone } from './sliding.ts';
import { nextBoardId } from './spaces.ts';
import type { Board, BoardOrientation, BoardRole, Cabinet } from './types.ts';

/** Hloubka vnitřku: od čela korpusu (za posuvnými dveřmi) k zádům – stejně jako příčky a pevné police. */
function insideY(c: Cabinet): [number, number] | null {
  const flat = c.boards.find((b) => b.gen === 'bottom') ?? c.boards.find((b) => b.role === 'carcass');
  if (!flat) return null;
  const [y0, y1] = boxRange(boardBox(flat), 'y');
  return [c.sliding ? slideZone(c.sliding, roleThickness(c.roles, 'door')) : y0, y1];
}

export function withBoard(
  c: Cabinet,
  role: BoardRole,
  name: string,
  orientation: BoardOrientation,
  k: LocalBox,
): { cabinet: Cabinet; id: string } {
  const id = nextBoardId(c.boards);
  const b: Board = { id, role, name, ...boardOfBox(orientation, k) };
  return { cabinet: { ...c, boards: [...c.boards, b] }, id };
}

/** Volná výška kolem bodu mezi vodorovnými deskami přihrádky. */
function freeZ(c: Cabinet, s: LaidSpace, p: InsidePoint): [number, number] {
  let [lo, hi] = [s.rect.z0, s.rect.z1];
  for (const b of c.boards) {
    if (b.orientation !== 'flat') continue;
    const k = boardBox(b);
    if (k.x > p.x || k.x + k.dx < p.x) continue;
    if (k.z >= p.z) hi = Math.min(hi, k.z);
    else if (k.z + k.dz <= p.z) lo = Math.max(lo, k.z + k.dz);
  }
  return [lo, hi];
}

const NO_ROOM = 'Sem se deska nevejde';

/** Příčka jen v části výšky: visí pod nejbližší deskou nad místem kliknutí. */
export function shortDivider(c: Cabinet, s: LaidSpace, p: InsidePoint) {
  const y = insideY(c);
  const t = barThickness(c);
  const x = edgeInside(s.rect.x0, s.rect.x1, p.x, t);
  if (!y || x === null) return NO_ROOM;
  const [lo, hi] = freeZ(c, s, p);
  const z = Math.max(lo, hi - SHORT_BOARD);
  if (hi - z < 50) return NO_ROOM;
  const k = { x, dx: t, y: y[0], dy: y[1] - y[0], z, dz: hi - z };
  return withBoard(c, 'carcass', 'příčka', 'side', k);
}

/** Vodorovná deska přihrádky: část šířky od bližší strany, nebo celá šířka. */
export function flatBoard(c: Cabinet, s: LaidSpace, p: InsidePoint, kind: 'short' | 'free') {
  const y = insideY(c);
  const role: BoardRole = kind === 'short' ? 'shelfFixed' : 'panel';
  const t = roleThickness(c.roles, role);
  const r = s.rect;
  const z = edgeInside(r.z0, r.z1, p.z, t);
  if (!y || z === null) return NO_ROOM;
  const w = r.x1 - r.x0;
  const dx = kind === 'short' ? Math.round(Math.min(SHORT_BOARD, w * 0.7)) : w;
  const x = kind === 'short' && p.x >= (r.x0 + r.x1) / 2 ? r.x1 - dx : r.x0;
  const k = { x, dx, y: y[0], dy: y[1] - y[0], z, dz: t };
  return withBoard(c, role, kind === 'short' ? 'police' : 'deska', 'flat', k);
}

/** Pevná deska k ručně přidané svislé desce (přihrádky k ní nesahají). */
export function boardToFace(c: Cabinet, host: Board, side: 'left' | 'right', z: number) {
  const k = boardBox(host);
  const point = { x: k.x + k.dx / 2, y: k.y + k.dy / 2, z };
  const t = roleThickness(c.roles, 'shelfFixed');
  const box = boxAtFace(c, host, side === 'left' ? 'x0' : 'x1', point, 'flat', t);
  return typeof box === 'string' ? box : withBoard(c, 'shelfFixed', ROLE_NAMES.shelfFixed, 'flat', box);
}
