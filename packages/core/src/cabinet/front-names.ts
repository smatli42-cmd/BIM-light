// Název a vlastní materiál čela při dělení a slučování přihrádek: čela dílů vzniknou s novým klíčem, ale jsou to
// pořád čela téže přihrádky (Rozhodl Code: Revit při dělení prvku přenese jeho parametry na obě části).
import type { GridPath } from '../panel-grid/types.ts';
import type { Board, Cabinet } from './types.ts';

/** Názvy, které dvířkům dává program; ty se řídí tím, jestli jsou jedna, nebo pár. */
const DOOR_NAMES: ReadonlySet<string> = new Set(['dvířka', 'dvířka levá', 'dvířka pravá']);

/** Název dílce po přestavbě: vlastní zůstane, výchozí název dvířek se řídí novým čelem. */
export const keptName = (was: string, fresh: string) =>
  DOOR_NAMES.has(was) && DOOR_NAMES.has(fresh) ? fresh : was;

const keyOf = (path: GridPath) => (path.length ? path.join('.') : 'r');

/** Čela přihrádky `to` převezmou název a materiál čel `from` skříně `was`; `from(i)` = přihrádka a číslo čela. */
export interface FrontSource {
  readonly to: GridPath;
  readonly from: (i: number) => { readonly path: GridPath; readonly i: number };
}

export function withFrontLooks(was: Cabinet, next: Cabinet, sources: readonly FrontSource[]): Cabinet {
  const old = new Map(was.boards.map((b) => [b.gen, b]));
  const look = (b: Board): Board => {
    const [kind, path, i] = (b.gen ?? '').split(':');
    const src = kind === 'front' && !b.locked && sources.find((s) => keyOf(s.to) === path);
    if (!src) return b;
    const f = src.from(Number(i));
    const o = old.get(`front:${keyOf(f.path)}:${f.i}`);
    if (!o || o.role !== b.role) return b;
    const name = keptName(o.name, b.name);
    return { ...b, name, ...(o.materialId !== undefined && { materialId: o.materialId }) };
  };
  return { ...next, boards: next.boards.map(look) };
}
