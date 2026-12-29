// Řady sestavy (navrh-nozky, etapa 2): kusy stejného natočení s navazující hloubkou tvoří řadu; řady se poznají
// ze skutečné polohy kusů (nic se neukládá). Rovná sestava = jedna řada. Linka do L a U je řetěz řad přes
// vnitřní rohy (zleva doprava při pohledu zepředu), ostrůvek dvě řady zády k sobě nebo řada, kolem které je
// místnost. Kus natočený jinak než po 90° do společného dílu nepatří – dílce jsou jen v jedné soustavě.
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { cabinetHeights, orderKey } from './members.ts';
import { linkRows, type CornerLink, type RowEnd, type RowLinks } from './row-links.ts';
import { quarterTurn, sideOf, type Rect, type Side } from './row-sides.ts';
import { memberBox, rangeBox, type SharedBox } from './shared-box.ts';

export interface AssemblyRow {
  /** Kusy řady zleva doprava (spodní pás dřív). */
  readonly cabs: readonly Cabinet[];
  /** Soustava řady (x po čele, y dozadu). */
  readonly frame: CabinetFrame;
  /** Obálka kusů v soustavě řady. */
  readonly box: SharedBox;
  /** Natočení proti soustavě dílu. */
  readonly turn: Side;
  /** Obdélník řady v soustavě dílu s doplněnými mezerami v rozích a u zad. */
  readonly rect: Rect;
  /** Konce ve vnitřním rohu s jinou řadou. */
  readonly corner: Readonly<Partial<Record<RowEnd, true>>>;
  /** Za zády stojí jiná řada (ostrůvek). */
  readonly backed: boolean;
  /** Skupina řad, které se dotýkají. */
  readonly cluster: number;
}

export interface AssemblyRows {
  /** Soustava dílu. */
  readonly frame: CabinetFrame;
  /** Řady po cestě: první skupina dřív, v ní řetěz přes rohy zleva doprava. */
  readonly rows: readonly AssemblyRow[];
  /** Začátek a konec: levý konec první řady a pravý konec poslední řady jejího řetězu. */
  readonly start: number;
  readonly end: number;
}

/** Řady stejného natočení s menší mezerou v hloubce jsou jedna (stůl s paravanem za ním). */
const SAME_ROW = 300;
const LEVEL = 300;

/** Obdélník obálky v soustavě `f` (osy rovnoběžné). */
export const rectIn = (m: Model, f: CabinetFrame, c: Cabinet): Rect => {
  const b = memberBox(m, f, c);
  return { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 };
};

export const joinRects = (a: Rect, b: Rect): Rect => ({
  x0: Math.min(a.x0, b.x0),
  x1: Math.max(a.x1, b.x1),
  y0: Math.min(a.y0, b.y0),
  y1: Math.max(a.y1, b.y1),
});

/** Kusy, které leží v soustavě `f` po násobcích 90°. */
export const squareTo = (m: Model, f: CabinetFrame, cabs: readonly Cabinet[]): Cabinet[] =>
  cabs.filter((c) => quarterTurn(f, cabinetFrame(m, c)) !== null);

interface Draft {
  cabs: Cabinet[];
  frame: CabinetFrame;
  turn: Side;
  /** Obdélník v soustavě řady (jen pro dělení podle hloubky). */
  own: Rect;
}

/** Kusy jednoho natočení rozdělené podle hloubky. */
function byDepth(m: Model, frame: CabinetFrame, turn: Side, cabs: readonly Cabinet[]): Draft[] {
  const list = cabs
    .map((c) => ({ c, own: rectIn(m, frame, c) }))
    .sort((p, q) => orderKey(p.own.y0) - orderKey(q.own.y0));
  const out: Draft[] = [];
  for (const { c, own } of list) {
    const last = out[out.length - 1];
    if (last && own.y0 <= last.own.y1 + SAME_ROW) {
      last.cabs.push(c);
      last.own = joinRects(last.own, own);
    } else out.push({ cabs: [c], frame, turn, own });
  }
  return out;
}

/** Kusy řady zleva doprava, spodní pás dřív (stejné pořadí jako označení členů rovné sestavy). */
function leftToRight(m: Model, frame: CabinetFrame, cabs: readonly Cabinet[]): Cabinet[] {
  const key = new Map(
    cabs.map((c) => {
      const k = cabinetBox(c);
      const mid = toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
      return [c.id, { row: Math.round(cabinetHeights(m, c).z0 / LEVEL), x: orderKey(toLocal(frame, mid).x) }];
    }),
  );
  const at = (c: Cabinet) => key.get(c.id) ?? { row: 0, x: 0 };
  return [...cabs].sort((p, q) => at(p).row - at(q).row || at(p).x - at(q).x);
}

function drafts(m: Model, frame: CabinetFrame, cabs: readonly Cabinet[]): Draft[] {
  const byTurn = new Map<Side, Cabinet[]>();
  for (const c of cabs) {
    const t = quarterTurn(frame, cabinetFrame(m, c));
    if (t !== null) byTurn.set(t, [...(byTurn.get(t) ?? []), c]);
  }
  return [...byTurn].flatMap(([turn, list]) => {
    // Řada po ose dílu má jeho soustavu, otočená soustavu svého prvního kusu.
    const own = turn === 0 ? frame : cabinetFrame(m, list[0] as Cabinet);
    return byDepth(m, own, turn, list);
  });
}

/** Skupina každé řady (dotýkající se řady mají stejné číslo). */
function clusters(n: number, links: RowLinks): number[] {
  const root = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : find(root[i] as number));
  for (const [a, b] of links.touching) root[Math.max(find(a), find(b))] = Math.min(find(a), find(b));
  return root.map((_, i) => find(i));
}

/** Pořadí řad: řetězy přes rohy (od řady bez levého rohu doprava), skupiny podle první řady. */
function pathOrder(n: number, corners: readonly CornerLink[], cluster: readonly number[]) {
  const next = (i: number, end: RowEnd) => corners.find((c) => c.i === i && c.end === end)?.j;
  const seen = new Set<number>();
  const chains: number[][] = [];
  const walk = (from: number) => {
    const chain: number[] = [];
    for (let i: number | undefined = from; i !== undefined && !seen.has(i); i = next(i, 'right')) {
      seen.add(i);
      chain.push(i);
    }
    chains.push(chain);
  };
  for (const k of new Set(cluster)) {
    const own = Array.from({ length: n }, (_, i) => i).filter((i) => cluster[i] === k);
    for (const i of own) if (next(i, 'left') === undefined) walk(i);
    for (const i of own) if (!seen.has(i)) walk(i);
  }
  return chains;
}

/** Řady z kusů `cabs` (v pořadí označení) v soustavě `frame`; žádný kus = null. */
export function assemblyRows(m: Model, frame: CabinetFrame, cabs: readonly Cabinet[]): AssemblyRows | null {
  // Pořadí řad před propojením = podle prvního kusu v seznamu (rovná sestava má jedinou řadu).
  const rank = new Map(cabs.map((c, i) => [c.id, i]));
  const first = (d: Draft) => Math.min(...d.cabs.map((c) => rank.get(c.id) ?? 0));
  // Řada v ose dílu je první (u ostrůvku mají obě řady kusy na stejných místech po ose).
  const axial = (d: Draft) => (d.turn === 0 ? 0 : 1);
  const list = drafts(m, frame, cabs).sort((p, q) => axial(p) - axial(q) || first(p) - first(q));
  if (!list.length) return null;
  const rects = list.map((d) => d.cabs.map((c) => rectIn(m, frame, c)).reduce(joinRects));
  const links = linkRows(list.map((d, i) => ({ turn: d.turn, rect: rects[i] as Rect })));
  const cluster = clusters(list.length, links);
  const chains = pathOrder(list.length, links.corners, cluster);
  const rows = chains.flat().map((i): AssemblyRow => {
    const d = list[i] as Draft;
    const inCorner = (end: RowEnd) => links.corners.some((c) => c.i === i && c.end === end);
    return {
      cabs: leftToRight(m, d.frame, d.cabs),
      frame: d.frame,
      box: rangeBox(m, d.frame, d.cabs) as SharedBox,
      turn: d.turn,
      rect: links.rects[i] as Rect,
      corner: { ...(inCorner('left') && { left: true }), ...(inCorner('right') && { right: true }) },
      backed: links.backed.has(i),
      cluster: cluster[i] as number,
    };
  });
  return { frame, rows, start: 0, end: (chains[0]?.length ?? 1) - 1 };
}

/** Strana konce řady v soustavě dílu. */
export const endSide = (r: AssemblyRow, end: RowEnd): Side => sideOf(r.turn, end);
