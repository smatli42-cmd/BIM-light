// Plán vložení do vnitřku skříně (menu nábytku, Vnitřek a Desky – schválená maketa 26. 12. 2026): z druhu věci
// a místa kliknutí spočítá skříň po vložení, náhled a míry. Rozhraní podle něj kreslí, příkaz cabinet.addInside
// ho ukládá – náhled a výsledek se proto nemůžou rozejít.
import { barOfBoard } from './double.ts';
import { boardBox } from './frame.ts';
import { boardToFace, flatBoard, shortDivider } from './inside-boards.ts';
import { addRails } from './inside-rails.ts';
import { addShelf } from './inside-shelves.ts';
import {
  barThickness,
  divideCols,
  divideEqual,
  divideRows,
  edgeInside,
  spaceAtPoint,
  withTree,
  type LaidSpace,
} from './inside-split.ts';
import { joinAtBar } from './inside-join.ts';
import {
  INSIDE_NAMES,
  MAX_SEVERAL,
  type InsideDim,
  type InsideIn,
  type InsidePlan,
  type InsidePoint,
  type InsideRect,
} from './inside-types.ts';
import { railBox } from './rails.ts';
import { roleThickness } from './roles.ts';
import { spaceKey, spacesOf } from './spaces.ts';
import { replaceAt } from '../panel-grid/edit.ts';
import type { Board, Cabinet, CabinetSpace } from './types.ts';

/** Výsledek jednoho druhu: skříň a id nových dílců, nebo proč to tu nejde. */
type Made = { cabinet: Cabinet; created: readonly string[]; dims?: readonly InsideDim[] } | string;

const NO_ROOM = 'Sem se deska nevejde – přihrádka je moc malá';

const byGen = (c: Cabinet, gens: readonly string[]) =>
  gens.flatMap((g) => c.boards.filter((b) => b.gen === g).map((b) => b.id));

const made = (next: Cabinet | string, gens: readonly string[]): Made => {
  if (typeof next === 'string') return next;
  const created = byGen(next, gens);
  return created.length
    ? { cabinet: next, created }
    : 'Do téhle přihrádky to nejde – mají ji zásuvky nebo čela';
};

/** Světlé míry vlevo a vpravo od svislé desky. */
const colDims = (s: LaidSpace, x: number, t: number, z: number): InsideDim[] => [
  { dir: 'h', from: s.rect.x0, to: x, at: z },
  { dir: 'h', from: x + t, to: s.rect.x1, at: z },
];
/** Světlá výška pod vodorovnou deskou. */
const underDim = (s: LaidSpace, z: number, x: number): InsideDim[] => [
  { dir: 'v', from: s.rect.z0, to: z, at: x },
];

function divider(c: Cabinet, s: LaidSpace, p: InsidePoint): Made {
  const t = barThickness(c);
  const x = edgeInside(s.rect.x0, s.rect.x1, p.x, t);
  if (x === null) return NO_ROOM;
  const m = made(divideCols(c, s, x), [`bar:${spaceKey(s.path)}:0`]);
  return typeof m === 'string' ? m : { ...m, dims: colDims(s, x, t, p.z) };
}

function fixedShelf(c: Cabinet, s: LaidSpace, p: InsidePoint): Made {
  const z = edgeInside(s.rect.z0, s.rect.z1, p.z, barThickness(c));
  if (z === null) return NO_ROOM;
  const m = made(divideRows(c, s, z), [`bar:${spaceKey(s.path)}:0`]);
  return typeof m === 'string' ? m : { ...m, dims: underDim(s, z, p.x) };
}

function several(c: Cabinet, s: LaidSpace, i: InsideIn): Made {
  const n = Math.min(MAX_SEVERAL, Math.max(1, Math.round(i.count ?? 2)));
  const dir = i.dir ?? 'cols';
  const gens = Array.from({ length: n }, (_, k) => `bar:${spaceKey(s.path)}:${k}`);
  const m = made(divideEqual(c, s, dir, n), gens);
  if (typeof m === 'string') return m;
  const first = m.cabinet.boards.find((b) => b.gen === gens[0]);
  const k = first ? boardBox(first) : null;
  const dims: InsideDim[] = !k
    ? []
    : dir === 'cols'
      ? [{ dir: 'h', from: s.rect.x0, to: k.x, at: i.point.z }]
      : [{ dir: 'v', from: k.z + k.dz, to: s.rect.z1, at: i.point.x }];
  return { ...m, dims };
}

function shelf(c: Cabinet, s: LaidSpace, p: InsidePoint, kind: 'shelf' | 'pullout'): Made {
  if (s.panel.front === 'drawers') return 'V přihrádce jsou zásuvky – police do ní nejde';
  const z = edgeInside(s.rect.z0, s.rect.z1, p.z, roleThickness(c.roles, 'shelfAdjustable'));
  if (z === null) return NO_ROOM;
  const n = kind === 'pullout' ? (s.panel.pullOuts ?? 0) : s.panel.shelves;
  const next = addShelf(c, s.path, s.panel, kind, z, (k, tree) => withTree(k, tree));
  const m = made(next, [`${kind}:${spaceKey(s.path)}:${n}`]);
  return typeof m === 'string' ? m : { ...m, dims: underDim(s, z, p.x) };
}

const one = (r: { cabinet: Cabinet; id: string } | string): Made =>
  typeof r === 'string' ? r : { cabinet: r.cabinet, created: [r.id] };

/** Vlastní deska a míra k ní. */
function loose(c: Cabinet, s: LaidSpace, i: InsideIn): Made {
  const p = i.point;
  if (i.kind === 'shortDivider') {
    const m = one(shortDivider(c, s, p));
    const x = edgeInside(s.rect.x0, s.rect.x1, p.x, barThickness(c)) ?? p.x;
    return typeof m === 'string' ? m : { ...m, dims: colDims(s, x, barThickness(c), p.z) };
  }
  const m = one(flatBoard(c, s, p, i.kind === 'shortShelf' ? 'short' : 'free'));
  if (typeof m === 'string') return m;
  const b = m.cabinet.boards.at(-1) as Board;
  return { ...m, dims: underDim(s, b.z, p.x) };
}

const distance = (b: Board, p: InsidePoint) => {
  const k = boardBox(b);
  const d = (v: number, lo: number, hi: number) => Math.max(lo - v, 0, v - hi);
  return Math.hypot(d(p.x, k.x, k.x + k.dx), d(p.z, k.z, k.z + k.dz));
};
const nearest = (list: readonly Board[], p: InsidePoint) =>
  list.reduce<Board | null>((a, b) => (a && distance(a, p) <= distance(b, p) ? a : b), null);

/** Zdvojit nejbližší (nebo vybranou) příčku či pevnou polici. */
function doubleBar(c: Cabinet, i: InsideIn): Made {
  const bars = c.boards.filter((b) => b.gen?.startsWith('bar:'));
  const own = i.boardId ? bars.filter((b) => b.id === i.boardId) : [];
  const host =
    own[0] ??
    nearest(
      bars.filter((b) => b.orientation === 'side'),
      i.point,
    ) ??
    nearest(bars, i.point);
  const at = host && barOfBoard(c, host.id);
  if (!host || !at) return 'Zdvojit jde příčka nebo pevná police – ve skříni zatím žádná není';
  if (at.gap !== null) return 'Tahle deska už je zdvojená – mezera se mění v záložce Nastavit';
  const next = withTree(
    c,
    replaceAt<CabinetSpace>(spacesOf(c), at.path, (n) =>
      n.kind === 'split' ? { ...n, bar: null, double: 0 } : n,
    ),
  );
  return made(next, [`${host.gen as string}:2`]);
}

/** Deska k jedné straně příčky: rozdělí přihrádku, která k ní přiléhá; u ruční desky přidá dílec k její ploše. */
function toSide(c: Cabinet, host: Board, side: 'left' | 'right', z: number): Made {
  const k = boardBox(host);
  const s = spaceAtPoint(c, side === 'left' ? k.x - 1 : k.x + k.dx + 1, z);
  const touch = s && Math.abs(side === 'left' ? s.rect.x1 - k.x : s.rect.x0 - k.x - k.dx) < 1;
  if (s && touch) return fixedShelf(c, s, { x: (s.rect.x0 + s.rect.x1) / 2, z });
  if (!s || host.gen) return side === 'left' ? 'Vlevo není přihrádka' : 'Vpravo není přihrádka';
  return one(boardToFace(c, host, side, z));
}

/** Deska k příčce vlevo, vpravo nebo na obě strany (tam, kde je místo). */
function toBar(c: Cabinet, i: InsideIn): Made {
  const p = i.point;
  const sides = c.boards.filter((b) => b.orientation === 'side');
  const host = (i.boardId && sides.find((b) => b.id === i.boardId)) || nearest(sides, p);
  if (!host) return 'Ve skříni není příčka ani bok';
  const k = boardBox(host);
  const z = Math.min(Math.max(p.z, k.z), k.z + k.dz);
  const want = i.kind === 'boardLeft' ? ['left'] : i.kind === 'boardRight' ? ['right'] : ['left', 'right'];
  let [cab, why] = [c, ''];
  const created: string[] = [];
  const dims: InsideDim[] = [];
  for (const side of want as ('left' | 'right')[]) {
    const m = toSide(cab, host, side, z);
    if (typeof m === 'string') why ||= m;
    else {
      cab = m.cabinet;
      created.push(...m.created);
      if (!dims.length) dims.push(...(m.dims ?? []));
    }
  }
  return created.length ? { cabinet: cab, created, dims } : why;
}

function make(c: Cabinet, i: InsideIn): Made {
  if (i.kind === 'double') return doubleBar(c, i);
  if (i.kind === 'boardLeft' || i.kind === 'boardRight' || i.kind === 'boardBoth') return toBar(c, i);
  const s = spaceAtPoint(c, i.point.x, i.point.z);
  if (!s) return 'Tady není přihrádka skříně';
  switch (i.kind) {
    case 'divider':
      return divider(c, s, i.point);
    case 'fixedShelf':
      return fixedShelf(c, s, i.point);
    case 'several':
      return several(c, s, i);
    case 'shelf':
    case 'pullout':
      return shelf(c, s, i.point, i.kind);
    case 'rail':
    case 'railPair':
    case 'railPullout':
      return addRails(c, s, i.kind, i.point);
    default:
      return loose(c, s, i);
  }
}

/** Obdélník nové věci na čele. */
function ghost(c: Cabinet, id: string): InsideRect[] {
  const b = c.boards.find((x) => x.id === id);
  const k = b ? boardBox(b) : railBox(c, id);
  return k ? [{ x0: k.x, x1: k.x + k.dx, z0: k.z, z1: k.z + k.dz }] : [];
}

/** Co vznikne kliknutím: skříň po vložení, náhled a míry; text = proč to tu nejde. */
export function planInside(c: Cabinet, i: InsideIn): InsidePlan | string {
  if (!c.corpus) return `${INSIDE_NAMES[i.kind]} jde jen do skříně s korpusem`;
  const m = make(c, i);
  if (typeof m === 'string') return m;
  const ghosts = m.created.flatMap((id) => ghost(m.cabinet, id));
  return { cabinet: m.cabinet, created: m.created, ghosts, dims: m.dims ?? [] };
}

/** Sloučit: přepážka pod kurzorem (nejbližší příčka nebo pevná police), která zmizí; text = proč to nejde. */
export function planJoin(c: Cabinet, p: InsidePoint): { boardId: string; ghost: InsideRect } | string {
  const bar = nearest(
    c.boards.filter((b) => b.gen?.startsWith('bar:') && barOfBoard(c, b.id)),
    p,
  );
  if (!bar) return 'Ve skříni není příčka ani pevná police, která by šla zrušit';
  const done = joinAtBar(c, bar);
  if (typeof done === 'string') return done;
  return { boardId: bar.id, ghost: ghost(c, bar.id)[0] as InsideRect };
}
