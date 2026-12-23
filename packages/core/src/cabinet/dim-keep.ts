// Řídicí kóta drží fyzické hrany dílců i při úpravách skříně (navrh-atyp-nabytek-2 3.4, kontrola rozdílu A1):
// zrcadlení prohodí levou a pravou hranu a obrátí pořadí úseků se zámky, rozdělení dílce převede odkaz na
// vzdálenější hranu na druhou polovinu, změna pořadí bodů zámky zruší (zámek patří dvojici dílců).
import type { Vec2 } from '../geometry/index.ts';
import { chainHorizontal, type DimAnchor, type LocalAxis } from './dim-anchors.ts';
import type { CabinetDim } from './types.ts';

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
  const locked = d.locked && chainHorizontal(d.points) ? [...d.locked].reverse() : d.locked;
  return { ...d, points, ...(anchors && { anchors }), ...(locked && { locked }) };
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
