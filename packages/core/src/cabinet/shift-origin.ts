// Posun počátku skříně o (dx, dy) v její soustavě: vše uložené v souřadnicích skříně dostane protiposun, takže
// v půdorysu stojí (tah levé nebo přední hrany desky stolu, základ 25 – hýbe se jen hrana).
import type { Vec3 } from '../covering/frame.ts';
import { alongAxis } from './fitting-side.ts';
import type { CabinetFitting } from './fittings.ts';
import type { SlatClad } from './slat-clad.ts';
import type { Cabinet, CabinetDim } from './types.ts';

function shiftDim(d: CabinetDim, dx: number, dy: number): CabinetDim {
  const [u, v] = d.view === 'section' ? [dy, 0] : d.view === 'plan' ? [dx, dy] : [dx, 0];
  return { ...d, points: d.points.map((p) => ({ x: p.x - u, y: p.y - v })) };
}

/** Zadaná poloha háčků a lišty: na boku a příčce je podél hloubky. */
const shiftFitting = (c: Cabinet, f: CabinetFitting, dx: number, dy: number): CabinetFitting =>
  f.x === undefined
    ? f
    : { ...f, x: f.x - (alongAxis(c.boards.find((b) => b.id === f.host)) === 'y' ? dy : dx) };

/** Dílce, díly po dráze, kování a kóty skříně po posunu jejího počátku (poloha skříně se tu nemění). */
export function shiftedContent(c: Cabinet, dx: number, dy: number): Cabinet {
  if (!dx && !dy) return c;
  const path = (ps: readonly Vec3[]) => ps.map((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
  const slat = (s: SlatClad): SlatClad =>
    s.host.kind === 'path' ? { ...s, host: { ...s.host, path: path(s.host.path) } } : s;
  return {
    ...c,
    boards: c.boards.map((b) => ({ ...b, x: b.x - dx, y: b.y - dy })),
    ...(c.profileParts && { profileParts: c.profileParts.map((p) => ({ ...p, path: path(p.path) })) }),
    ...(c.bentBoards && { bentBoards: c.bentBoards.map((b) => ({ ...b, path: path(b.path) })) }),
    ...(c.slatClads && { slatClads: c.slatClads.map(slat) }),
    ...(c.fittings && { fittings: c.fittings.map((f) => shiftFitting(c, f, dx, dy)) }),
    ...(c.dims && { dims: c.dims.map((d) => shiftDim(d, dx, dy)) }),
  };
}
