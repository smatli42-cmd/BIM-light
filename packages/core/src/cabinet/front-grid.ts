// Nezávislá čela (atyp A2, navrh-atyp-nabytek-2 3.8, Rozhodl Code 7 – podle Polyboardu): skříň může mít
// vlastní mřížku čel přes celé čelo (mřížka polí, základ 18), nezávislou na dělení přihrádek. Pole = čelo
// (dvířka, pár, zásuvky, výplň, otevřené) s pantem, druhem pantu, úchytkou a prosklením jako přihrádka.
// Velikost dílu = viditelný rozměr čela (spára 3 mm mezi poli); rovnoměrné díly mají stejná čela.
// Vygenerované dílce mají klíč `face:<pole>:i`; čela přihrádek `front:<přihrádka>:i` (fronts.ts).
import { nodeAt } from '../panel-grid/edit.ts';
import { layoutGrid, type LaidPanel, type LaidSplit } from '../panel-grid/layout.ts';
import type { GridNode, GridRect } from '../panel-grid/types.ts';
import { DOOR_GAP } from './corpus.ts';
import { outerEdge, overlayOf } from './fronts.ts';
import { toAxis } from './grid-axis.ts';
import type { Board, Cabinet, CabinetSpace, CorpusParams, SpaceNode } from './types.ts';

/** Pole mřížky čel: obsah čela přihrádky bez polic a tyčí. */
export type FrontCell = Pick<
  CabinetSpace,
  | 'kind'
  | 'front'
  | 'hinge'
  | 'overlay'
  | 'drawers'
  | 'drawerHeights'
  | 'drawerDepth'
  | 'handle'
  | 'glazing'
  | 'styleId'
>;
export type FrontNode = GridNode<FrontCell>;

/** Klíč dílce pole nezávislých čel. */
export const FACE = 'face';

/** Obrys celého čela skříně (naložená čela: od kraje ke kraji, od soklu nahoru). */
export const frontOuter = (p: CorpusParams): GridRect => ({ x0: 0, x1: p.width, z0: p.plinth, z1: p.height });

const EPS = 0.5;

/** Hrany pole na kraji čela podle druhu pantu (polonaložené / vložené ustoupí jako u přihrádek). */
function fit(r: GridRect, o: GridRect, s: number, cell: FrontCell): GridRect {
  const m = overlayOf(cell);
  return {
    x0: r.x0 <= o.x0 + EPS ? outerEdge(o.x0, s, 1, m) : r.x0,
    x1: r.x1 >= o.x1 - EPS ? outerEdge(o.x1, s, -1, m) : r.x1,
    z0: r.z0 <= o.z0 + EPS ? outerEdge(o.z0, s, 1, m) : r.z0,
    z1: r.z1 >= o.z1 - EPS ? outerEdge(o.z1, s, -1, m) : r.z1,
  };
}

/** Obrys čela rozšířený na kraj celého čela tam, kde ho ustoupil pant (zpět k velikostem mřížky). */
export function unfit(r: GridRect, o: GridRect, s: number): GridRect {
  const near = (a: number, b: number) => Math.abs(a - b) <= s + DOOR_GAP + EPS;
  return {
    x0: near(r.x0, o.x0) ? o.x0 : r.x0,
    x1: near(r.x1, o.x1) ? o.x1 : r.x1,
    z0: near(r.z0, o.z0) ? o.z0 : r.z0,
    z1: near(r.z1, o.z1) ? o.z1 : r.z1,
  };
}

export interface FrontLayout {
  /** Pole s obrysem čela (po úpravě kraje podle pantu). */
  readonly panels: readonly LaidPanel<FrontCell>[];
  /** Dělení s hranicemi dílů (osy spár). */
  readonly splits: readonly LaidSplit[];
}

/** Rozložení mřížky čel na čele skříně; s = tloušťka korpusu. */
export function laidFronts(p: CorpusParams, s: number, faces: FrontNode): FrontLayout {
  const o = frontOuter(p);
  const len = (r: GridRect, cols: boolean) => (cols ? r.x1 - r.x0 : r.z1 - r.z0);
  const lay = layoutGrid(toAxis(faces, len, o, DOOR_GAP), o, DOOR_GAP);
  return { panels: lay.panels.map((x) => ({ ...x, rect: fit(x.rect, o, s, x.panel) })), splits: lay.splits };
}

/** Pole čela, ze kterého je dílec: mřížka (`spaces` přihrádky / `fronts` nezávislá čela) a cesta. */
export function frontCellRef(b: Pick<Board, 'gen'>): { grid: 'spaces' | 'fronts'; path: number[] } | null {
  const m = /^(front|face):([^:]+):\d+$/.exec(b.gen ?? '');
  if (!m) return null;
  const path = m[2] === 'r' ? [] : (m[2] as string).split('.').map(Number);
  return { grid: m[1] === FACE ? 'fronts' : 'spaces', path };
}

/** Obsah čela dílce (přihrádka, nebo pole nezávislých čel); jiný dílec = null. */
export function frontCellOf(c: Pick<Cabinet, 'fronts' | 'spaces'>, b: Pick<Board, 'gen'>): FrontCell | null {
  const ref = frontCellRef(b);
  const root: GridNode<FrontCell> | undefined = ref?.grid === 'fronts' ? c.fronts : c.spaces;
  if (!ref || !root) return null;
  try {
    const n = nodeAt(root, ref.path);
    return n.kind === 'panel' ? (n as FrontCell) : null;
  } catch {
    return null;
  }
}

/**
 * Sklopné čelo spotřebiče (S2): integrované čelo bez strany závěsu (myčka) – v půdorysu bez oblouku,
 * v pohledu značka vrcholem nahoru. Dvířka bez závěsu jinde se kreslí jako dřív (závěs vlevo).
 */
export function tiltFront(c: Cabinet, b: Board): boolean {
  if (b.role !== 'door' || b.hinge) return false;
  return frontCellOf(c, b)?.front === 'integrated';
}

/** Má mřížka (přihrádky nebo čela) naložené čelo? (Korpus pak stojí za čely.) */
export const hasFront = (n: GridNode<FrontCell> | SpaceNode): boolean =>
  n.kind === 'panel'
    ? (n as FrontCell).front !== 'none' && (n as FrontCell).overlay !== 'inset'
    : n.children.some((x) => hasFront(x as GridNode<FrontCell>));
