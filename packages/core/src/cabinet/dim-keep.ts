// Řídicí kóta drží fyzické hrany dílců i při úpravách skříně (navrh-atyp-nabytek-2 3.4, kontrola rozdílu A1):
// zrcadlení prohodí levou a pravou hranu a obrátí pořadí úseků se zámky, rozdělení dílce převede odkaz na
// vzdálenější hranu na druhou polovinu, změna pořadí bodů zámky zruší (zámek patří dvojici dílců).
import type { Vec2 } from '../geometry/index.ts';
import { apply, type Similarity } from '../group/placement.ts';
import { anchorBox } from './dim-cutouts.ts';
import { chainHorizontal, resolveDimPoints, type DimAnchor, type LocalAxis } from './dim-anchors.ts';
import type { Cabinet, CabinetDim } from './types.ts';

const SWAP_X: Partial<Record<DimAnchor['edge'], DimAnchor['edge']>> = { x0: 'x1', x1: 'x0' };

/** Kóta zrcadlené skříně (flipX = obraz souřadnice x, target = nové id cíle); body řezu se nemění. */
export function mirrorDim(
  d: CabinetDim,
  flipX: (x: number) => number,
  target: (id: string) => string = (id) => id,
): CabinetDim {
  const to = (a: DimAnchor | null) => a && { ...a, board: target(a.board), edge: SWAP_X[a.edge] ?? a.edge };
  const anchors = d.anchors?.map(to);
  if (d.view === 'section') return { ...d, ...(anchors && { anchors }) };
  const points = d.points.map((p) => ({ ...p, x: flipX(p.x) }));
  const h = chainHorizontal(d.points);
  const locked = d.locked && h ? [...d.locked].reverse() : d.locked;
  // Čára svislé kóty v čele přejde na druhou stranu s body; půdorys je v osách výkresu (turnedPlanDims).
  const offset = d.view === 'front' && !h ? 0 - d.offset : d.offset;
  return { ...d, points, offset, ...(anchors && { anchors }), ...(locked && { locked }) };
}

/** Je kóta v půdorysu skříně natočené o `deg` vodorovná v kresbě? */
function planHorizontal(points: readonly Vec2[], deg: number): boolean {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return chainHorizontal(points.map((p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c })));
}

/**
 * Skříň `next` po otočení nebo zrcadlení skříně `was` shodností `t`: odsazení kót půdorysu
 * je v osách výkresu, takže se otočí s ní – kóta zůstane na své straně skříně.
 */
export function turnedPlanDims(was: Cabinet, next: Cabinet, t: Similarity): Cabinet {
  if (!next.dims?.some((d) => d.view === 'plan')) return next;
  const dims = next.dims.map((d, i) => {
    const old = was.dims?.[i];
    if (d.view !== 'plan' || !old) return d;
    const v = planHorizontal(old.points, was.angle) ? { x: 0, y: old.offset } : { x: old.offset, y: 0 };
    const [p, o] = [apply(t, v), apply(t, { x: 0, y: 0 })];
    const side = planHorizontal(d.points, next.angle) ? p.y - o.y : p.x - o.x;
    return Math.abs(side) < 1e-6 ? d : { ...d, offset: Math.sign(side) * Math.abs(old.offset) };
  });
  return { ...next, dims };
}

/**
 * Kóty po rozdělení dílce boardId v ose axis: odkaz na hranu `<axis>1` a na výřezy `moved` (přešly do druhé
 * poloviny) přejde na druhou polovinu newId.
 */
export function dimsAfterSplit(
  dims: readonly CabinetDim[] | undefined,
  boardId: string,
  axis: LocalAxis,
  newId: string,
  moved: readonly string[] = [],
): CabinetDim[] | undefined {
  const far = `${axis}1`;
  const goes = (a: DimAnchor | null | undefined) =>
    a?.board === boardId && (a.cutout ? moved.includes(a.cutout) : a.edge === far);
  return dims?.map((d) =>
    d.anchors?.some(goes)
      ? { ...d, anchors: d.anchors.map((a) => (a && goes(a) ? { ...a, board: newId } : a)) }
      : d,
  );
}

/** Pořadí bodů podél kóty (index bodů seřazených podle polohy). */
const order = (pts: readonly Vec2[]) => {
  const h = chainHorizontal(pts);
  return pts
    .map((p, i) => ({ v: h ? p.x : p.y, i }))
    .sort((a, b) => a.v - b.v)
    .map((x) => x.i)
    .join(',');
};

/** Zůstanou zámky úseků v platnosti po změně bodů (stejný počet i pořadí podél kóty)? */
export const locksStay = (before: readonly Vec2[], after: readonly Vec2[]) =>
  before.length === after.length && order(before) === order(after);

/**
 * Vlastní kóty skříně `old` na jejím novém obsahu `next` (aktualizace z knihovny): odkaz na dílec, který tam není
 * nebo je pod jeho číslem jiný, se zruší a konec kóty zůstane, kde byl.
 */
export function dimsOnUpdated(old: Cabinet, next: Cabinet): CabinetDim[] {
  const who = (c: Cabinet, id: string) => {
    const b = c.boards.find((x) => x.id === id);
    return b && (b.gen ?? `ruční ${b.name}`);
  };
  const stays = (a: DimAnchor | null) =>
    !a || (!!anchorBox(next, a) && who(old, a.board) === who(next, a.board));
  return (old.dims ?? []).map((d) => {
    if (!d.anchors || d.anchors.every(stays)) return d;
    const { anchors, locked: _l, ...rest } = d;
    const kept = anchors.map((a) => (stays(a) ? a : null));
    return {
      ...rest,
      points: resolveDimPoints(old, d) ?? d.points,
      ...(kept.some(Boolean) && { anchors: kept }),
    };
  });
}
