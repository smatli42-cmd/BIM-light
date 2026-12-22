// Nástroj „Na plochu“ editoru atypu (navrh-atyp-nabytek-2 3.6, A1c): rozdělit dílec čarou a přidat desku
// kolmo k ploše dílce až k nejbližšímu protějšímu dílci (imos „vložit do prostoru“). Otvor = stávající výřez
// (cutout.add). Jen geometrie v lokální soustavě skříně – zápis dělají příkazy (board-tools.ts).
import type { Vec2 } from '../geometry/index.ts';
import { boxRange, edgeValue, type BoxEdge, type LocalAxis } from './dim-anchors.ts';
import { boardBox, boardFromBox, cabinetBox, type LocalBox } from './frame.ts';
import type { Board, BoardOrientation, BoardRole, Cabinet } from './types.ts';

/** Osa tloušťky dílce podle natočení (types.ts, BoardOrientation). */
export const NORMAL_AXIS: Readonly<Record<BoardOrientation, LocalAxis>> = {
  front: 'y',
  side: 'x',
  flat: 'z',
};
const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;
const AXES: readonly LocalAxis[] = ['x', 'y', 'z'];
/** Délka desky ve volném prostoru (bez protějšku), návrh 3.6 bod 3. */
export const FREE_BOARD_LENGTH = 400;

/** Osy v rovině desky (u po délce, v po šířce – stejně jako souřadnice výřezu). */
export function boardPlaneAxes(o: BoardOrientation): readonly [LocalAxis, LocalAxis] {
  return o === 'front' ? ['x', 'z'] : o === 'side' ? ['y', 'z'] : ['x', 'y'];
}

const withRange = (k: LocalBox, a: LocalAxis, lo: number, hi: number): LocalBox =>
  ({ ...k, [a]: lo, [SIZE[a]]: hi - lo }) as LocalBox;

/** Dílec rozdělený čarou kolmo na osu `axis` v místě `at` (spára `gap`); výřezy podle polohy středu. */
export function splitBoardAt(
  b: Board,
  axis: LocalAxis,
  at: number,
  gap: number,
  newId: string,
): readonly [Board, Board] | string {
  const [u, v] = boardPlaneAxes(b.orientation);
  if (axis !== u && axis !== v) return `Dílec jde rozdělit jen v jeho rovině (osa ${u} nebo ${v}).`;
  // Tvarovaný dílec (A3b) se nedělí – obrys by se protáhl na polovinu; nejdřív Obdélník nebo úprava obrysu.
  if (b.outline)
    return 'Dílec z obrysu rozdělit nejde – uprav jeho obrys (Upravit obrys), nebo ho vrať na obdélník.';
  const k = boardBox(b);
  const [lo, hi] = boxRange(k, axis);
  const [a1, b0] = [at - gap / 2, at + gap / 2];
  if (a1 - lo < 1 || hi - b0 < 1) return `Čára rozdělení musí ležet uvnitř dílce (${lo}–${hi} mm).`;
  const first = boardFromBox(b, withRange(k, axis, lo, a1));
  const second = boardFromBox(b, withRange(k, axis, b0, hi));
  const coord = axis === u ? 'x' : 'y';
  const cuts = b.cutouts ?? [];
  const mine = cuts.filter((c) => c[coord] < at - lo);
  const rest = cuts.filter((c) => c[coord] >= at - lo).map((c) => ({ ...c, [coord]: c[coord] - (b0 - lo) }));
  const { gen: _g, locked: _l, hold: _h, cutouts: _c, outlineBlockId: _o, ...plain } = second;
  const one: Board = { ...first, cutouts: mine, ...(b.gen && { locked: true }) };
  const two: Board = { ...plain, id: newId, name: `${b.name} 2`, cutouts: rest };
  // Horní díl zkráceného boku už na soklu nestojí.
  if (axis === v) delete (two as { floorZ?: number }).floorZ;
  return [clean(one), clean(two)];
}

const clean = (b: Board): Board => {
  if (b.cutouts?.length) return b;
  const { cutouts: _, ...rest } = b;
  return rest;
};

/** Plocha dílce směrem dovnitř skříně (k jejímu středu po ose tloušťky). */
export function inwardFace(c: Cabinet, b: Board): BoxEdge {
  const n = NORMAL_AXIS[b.orientation];
  const [k, all] = [boardBox(b), cabinetBox(c)];
  const mid = (k[n] + k[n] + k[SIZE[n]]) / 2;
  const cmid = (all[n] + all[n] + all[SIZE[n]]) / 2;
  return `${n}${mid <= cmid ? '1' : '0'}` as BoxEdge;
}

/** Výchozí natočení nové desky: police vodorovně, příčka (korpus) svisle napříč; kolmo k hostiteli. */
export function addedOrientation(host: Board, role: BoardRole): BoardOrientation {
  if (role === 'carcass' && host.orientation !== 'side') return 'side';
  if (host.orientation === 'flat') return role === 'back' ? 'front' : 'side';
  return role === 'back' || role === 'door' ? 'front' : 'flat';
}

/** Výchozí role nové desky: na dno / strop příčka, jinak pevná police. */
export const addedRole = (host: Board): BoardRole => (host.orientation === 'flat' ? 'carcass' : 'shelfFixed');

const overlaps = (r: [number, number], lo: number, hi: number) => r[1] > lo + 0.5 && r[0] < hi - 0.5;
const holds = (r: [number, number], v: number) => v >= r[0] - 0.5 && v <= r[1] + 0.5;

/** Kvádr nové desky kolmo k ploše `face` hostitele v bodě `p` (lokální x, y, z), tloušťka `t`. */
export function boxAtFace(
  c: Cabinet,
  host: Board,
  face: BoxEdge,
  p: { x: number; y: number; z: number },
  orientation: BoardOrientation,
  t: number,
): LocalBox | string {
  const h = face[0] as LocalAxis;
  const n = NORMAL_AXIS[orientation];
  if (h !== NORMAL_AXIS[host.orientation]) return `Plocha ${face} není líc ani rub dílce ${host.id}.`;
  if (n === h) return 'Nová deska musí být kolmo k ploše (jiné natočení než hostitel).';
  const w = AXES.find((a) => a !== h && a !== n) as LocalAxis;
  const hk = boardBox(host);
  const start = edgeValue(hk, face);
  const dir = face[1] === '1' ? 1 : -1;
  const pn = Math.round(p[n] - t / 2);
  const others = c.boards.filter((b) => b.id !== host.id).map(boardBox);
  const slab = (k: LocalBox) => overlaps(boxRange(k, n), pn, pn + t);
  // Protějšek: nejbližší dílec ve směru plochy, přes který prochází místo kliku.
  let opp: LocalBox | null = null;
  let dist = Infinity;
  for (const k of others) {
    if (!slab(k) || !holds(boxRange(k, w), p[w])) continue;
    const [lo, hi] = boxRange(k, h);
    const d = dir > 0 ? lo - start : start - hi;
    if (d >= 1 && d < dist) [opp, dist] = [k, d];
  }
  const len = opp ? dist : FREE_BOARD_LENGTH;
  const [h0, h1] = dir > 0 ? [start, start + len] : [start - len, start];
  let [w0, w1] = boxRange(hk, w);
  if (opp) [w0, w1] = [Math.max(w0, boxRange(opp, w)[0]), Math.min(w1, boxRange(opp, w)[1])];
  // Dílce kolmo na třetí osu (záda, dvířka) desku zkrátí, ať do nich nezajede.
  for (const k of others) {
    if (!slab(k) || !overlaps(boxRange(k, h), h0, h1) || k[SIZE[w]] > k[SIZE[h]]) continue;
    const [lo, hi] = boxRange(k, w);
    if (hi <= p[w] + 0.5) w0 = Math.max(w0, hi);
    else if (lo >= p[w] - 0.5) w1 = Math.min(w1, lo);
  }
  if (w1 - w0 < 1) return 'Na tomto místě se deska nevejde.';
  let k: LocalBox = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
  k = withRange(withRange(withRange(k, n, pn, pn + t), h, h0, h1), w, w0, w1);
  return k;
}

/** Deska z kvádru s natočením (bez id a role – doplní příkaz). */
export function boardOfBox(orientation: BoardOrientation, k: LocalBox) {
  const b = boardFromBox(
    { id: '', role: 'panel', name: '', orientation, x: 0, y: 0, z: 0, length: 0, width: 0, thickness: 0 },
    k,
  );
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    orientation,
    x: r(b.x),
    y: r(b.y),
    z: r(b.z),
    length: r(b.length),
    width: r(b.width),
    thickness: r(b.thickness),
  };
}

/** Bod v rovině pohledu (vodorovná, svislá) na lokální 3D bod; chybějící osa = střed dílce. */
export function pointOnBoard(b: Board, axes: readonly [LocalAxis, LocalAxis], q: Vec2) {
  const k = boardBox(b);
  const p = { x: k.x + k.dx / 2, y: k.y + k.dy / 2, z: k.z + k.dz / 2 };
  return { ...p, [axes[0]]: q.x, [axes[1]]: q.y };
}
