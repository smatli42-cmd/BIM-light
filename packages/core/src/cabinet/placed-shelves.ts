// Police posazené do výšky (menu nábytku, Vnitřek › Police): ruční je na nich jen výška. Šířku, hloubku a tloušťku
// dál drží přihrádka a s policí, kterou přihrádka už nemá, zmizí i dílec. Police upravená jinak (délka, obrys, zámek
// ikonou) je obyčejný zamčený dílec a přestavba ji nechá být.
import type { GridRect } from '../panel-grid/types.ts';
import type { Board } from './types.ts';

type Gen = Omit<Board, 'id'>;

const SHELF = /^(?:shelf|pullout):([^:]+):/;
const SHAPE = ['x', 'y', 'length', 'width', 'thickness'] as const;

/** Posazené police podle id dílce; `generated` = dílce, které by z dnešních přihrádek vznikly. */
export function placedShelves(boards: readonly Board[], generated: () => readonly Gen[]) {
  const mine = boards.filter((b) => b.locked && !b.hold && !b.outline && SHELF.test(b.gen ?? ''));
  if (!mine.length) return new Set<string>();
  const byGen = new Map(generated().map((g) => [g.gen, g]));
  const onlyZ = (b: Board) => {
    const g = byGen.get(b.gen);
    return !!g && g.role === b.role && SHAPE.every((k) => Math.abs(g[k] - b[k]) < 0.01);
  };
  return new Set(mine.filter(onlyZ).map((b) => b.id));
}

/** Dílec bez zámku (přestavba ho smí změnit nebo zrušit). */
export function unlocked(b: Board): Board {
  const { locked: _l, hold: _h, ...free } = b;
  return free;
}

/** Posazené police bez zámku, aby je přestavba přizpůsobila přihrádce. */
export const relaxed = (boards: readonly Board[], placed: ReadonlySet<string>) =>
  placed.size ? boards.map((b) => (placed.has(b.id) ? unlocked(b) : b)) : boards;

/** Po přestavbě: posazené police zpět do své výšky; kde už by z přihrádky trčely, zůstanou rovnoměrně. */
export function settled(
  boards: readonly Board[],
  was: readonly Board[],
  placed: ReadonlySet<string>,
  rectOf: (spaceKey: string) => GridRect | undefined,
): readonly Board[] {
  if (!placed.size) return boards;
  const old = new Map(was.filter((b) => placed.has(b.id)).map((b) => [b.id, b]));
  return boards.map((b) => {
    const o = old.get(b.id);
    const r = o && rectOf(SHELF.exec(b.gen ?? '')?.[1] ?? '');
    if (!o || !r || o.z < r.z0 - 0.01 || o.z + b.thickness > r.z1 + 0.01) return b;
    return { ...o, ...b, z: o.z, locked: true };
  });
}
