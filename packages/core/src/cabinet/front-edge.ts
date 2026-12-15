// Tah hrany a řídicí kóta čela z mřížky nezávislých čel (atyp A2): hrana čela se posune posunem spáry dělení
// čel – pole roste, soused za spárou se zmenší o totéž; ostatní čela i vnitřek korpusu stojí. Dílec zůstává
// vygenerovaný (bez zámku), jako příčka u přihrádek (Rozhodl Code A1 3).
import { boardBox } from './frame.ts';
import { frontCellRef, frontOuter, laidFronts, unfit, type FrontCell, type FrontNode } from './front-grid.ts';
import { roleThickness } from './roles.ts';
import { boxRange, type BoxEdge } from './dim-anchors.ts';
import { replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridSplit } from '../panel-grid/types.ts';
import type { Cabinet } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Je dílec čelem z mřížky nezávislých čel? */
export const isFaceBoard = (c: Cabinet, boardId: string) => {
  const b = c.boards.find((x) => x.id === boardId);
  return !!b && !b.locked && !!c.fronts && frontCellRef(b)?.grid === 'fronts';
};

/** Dělení nad polem, ve kterém má hrana souseda: cesta dělení, index pole a souseda. */
function splitFor(root: FrontNode, path: GridPath, edge: BoxEdge) {
  const dir = edge[0] === 'x' ? 'cols' : 'rows';
  // Sloupce zleva: x0 → soused vlevo (i − 1); řady shora: z1 (horní hrana) → soused nad (i − 1).
  const back = edge === 'x0' || edge === 'z1';
  for (let k = path.length - 1; k >= 0; k--) {
    const at = path.slice(0, k);
    let n: FrontNode = root;
    for (const j of at) n = (n as GridSplit<FrontCell>).children[j] as FrontNode;
    const sp = n as GridSplit<FrontCell>;
    const i = path[k] as number;
    const j = back ? i - 1 : i + 1;
    if (sp.dir === dir && j >= 0 && j < sp.children.length) return { at, i, j };
  }
  return null;
}

/**
 * Mřížka čel s hranou `edge` čela `boardId` na souřadnici `value`; text = proč to nejde, null = dílec není
 * čelem z mřížky nezávislých čel.
 */
export function faceEdgeTree(
  c: Cabinet,
  boardId: string,
  edge: BoxEdge,
  value: number,
): FrontNode | string | null {
  const b = c.boards.find((x) => x.id === boardId);
  const ref = b && frontCellRef(b);
  if (!b || !c.fronts || !c.corpus || ref?.grid !== 'fronts' || b.locked) return null;
  if (edge[0] === 'y') return 'Čelo se posouvá jen v rovině čela';
  const hit = splitFor(c.fronts, ref.path, edge);
  if (!hit) return 'Hrana čela je na kraji čela skříně – mění ji rozměr korpusu';
  const k = boardBox(b);
  const a = edge[0] as 'x' | 'z';
  const old = boxRange(k, a)[edge[1] === '0' ? 0 : 1];
  // Hrana x1 / z1 doprava / nahoru pole zvětší, hrana x0 / z0 doleva / dolů také.
  const g = (value - old) * (edge[1] === '1' ? 1 : -1);
  const s = roleThickness(c.roles, 'carcass');
  const o = frontOuter(c.corpus);
  const cells = laidFronts(c.corpus, s, c.fronts).panels;
  const ext = (i: number) => {
    const p = [...hit.at, i];
    const rs = cells.filter((x) => p.every((v, n) => x.path[n] === v)).map((x) => unfit(x.rect, o, s));
    return a === 'x'
      ? Math.max(...rs.map((r) => r.x1)) - Math.min(...rs.map((r) => r.x0))
      : Math.max(...rs.map((r) => r.z1)) - Math.min(...rs.map((r) => r.z0));
  };
  const [si, sj] = [ext(hit.i) + g, ext(hit.j) - g];
  if (si < 50 || sj < 50) return 'Čelo by bylo menší než 50 mm';
  return replaceAt(c.fronts, hit.at, (n) => {
    const sp = n as GridSplit<FrontCell>;
    const sizes = sp.sizes.map((v, x) => (x === hit.i ? r1(si) : x === hit.j ? r1(sj) : v));
    return { ...sp, sizes };
  });
}
