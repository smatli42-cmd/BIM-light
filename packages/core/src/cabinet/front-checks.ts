// Kontroly nezávislých čel (atyp A2, navrh-atyp-nabytek-2 3.8, Rozhodl Code 7): nesoulad čel s vnitřkem
// korpusu se nezakazuje, jen ohlásí (jako nika spotřebiče): pant bez boku / příčky za hranou závěsu, dvířka
// přes příčku, zásuvky přes víc přihrádek (výsuv podle přihrádky s větším překryvem, front-inside.ts).
import { boardBox } from './frame.ts';
import { frontCellRef, laidFronts } from './front-grid.ts';
import { mostOverlap, overlapArea } from './front-inside.ts';
import { flapOf } from './door-types.ts';
import { hingeEdges, roleThickness } from './roles.ts';
import { laidSpaces } from './spaces.ts';
import type { Board, Cabinet } from './types.ts';

/** Vůle hrany závěsu od boku / příčky (mm): vložená dvířka mají spáru 3 mm. */
const REACH = 4;
const EPS = 0.5;

/** Svislé desky korpusu (boky, příčky) jako rozsahy x a z. */
function uprights(c: Cabinet) {
  return c.boards
    .filter((b) => b.role === 'carcass' && b.orientation === 'side')
    .map((b) => {
      const k = boardBox(b);
      return { x0: k.x, x1: k.x + k.dx, z0: k.z, z1: k.z + k.dz };
    });
}

const zTouch = (a: { z0: number; z1: number }, k: { z: number; dz: number }) =>
  Math.min(a.z1, k.z + k.dz) - Math.max(a.z0, k.z) > EPS;

/** Výklop a sklopná dvířka: za hranou závěsů musí být strop, dno nebo pevná police; přes příčku jdou běžně. */
function flapProblems(c: Cabinet, b: Board, name: string): string[] {
  const k = boardBox(b);
  const z = flapOf(b) === 'top' ? k.z + k.dz : k.z;
  const held = c.boards
    .filter((x) => x.orientation === 'flat' && (x.role === 'carcass' || x.role === 'shelfFixed'))
    .map(boardBox)
    .some(
      (x) =>
        z >= x.z - REACH &&
        z <= x.z + x.dz + REACH &&
        Math.min(x.x + x.dx, k.x + k.dx) - Math.max(x.x, k.x) > EPS,
    );
  return held ? [] : [`${name}: pant na desce chybí – za hranou závěsů není strop, dno ani pevná police`];
}

/** Hlášky dvířek: pant bez opory, dvířka přes příčku. */
function doorProblems(c: Cabinet, b: Board, name: string): string[] {
  const k = boardBox(b);
  const ups = uprights(c).filter((u) => zTouch(u, k));
  const out: string[] = [];
  if (flapOf(b)) return flapProblems(c, b, name);
  const edges = b.hinge === undefined ? [] : [hingeEdges({ hinge: b.hinge, x: k.x, length: k.dx }).hinge];
  for (const x of edges)
    if (!ups.some((u) => x >= u.x0 - REACH && x <= u.x1 + REACH))
      out.push(`${name}: pant na příčce chybí – za hranou závěsu není bok ani příčka`);
  const s = roleThickness(c.roles, 'carcass');
  if (ups.some((u) => u.x0 > k.x + s + EPS && u.x1 < k.x + k.dx - s - EPS))
    out.push(`${name}: dvířka přes příčku`);
  return out;
}

/** Hlášky nezávislých čel skříně (prázdné = v pořádku, nebo skříň čela z přihrádek). */
export function frontProblems(c: Cabinet): string[] {
  if (!c.fronts || !c.corpus) return [];
  const cells = laidFronts(c.corpus, roleThickness(c.roles, 'carcass'), c.fronts).panels;
  const spaces = laidSpaces(c).spaces;
  const label = (path: readonly number[]) => `Čelo ${path.map((i) => i + 1).join('.') || '1'}`;
  const out: string[] = [];
  for (const b of c.boards) {
    const ref = frontCellRef(b);
    if (ref?.grid !== 'fronts' || b.role !== 'door') continue;
    out.push(...doorProblems(c, b, `${label(ref.path)} (${b.name})`));
  }
  for (const x of cells) {
    if (x.panel.front !== 'drawers') continue;
    const n = spaces.filter((s) => overlapArea(s.rect, x.rect) > 1).length;
    const i = mostOverlap(spaces, x.rect);
    const at = spaces[i]?.path.map((v) => v + 1).join('.') || '1';
    if (n > 1) out.push(`${label(x.path)}: zásuvky přes ${n} přihrádky – výsuv podle přihrádky ${at}`);
  }
  return [...new Set(out)];
}
