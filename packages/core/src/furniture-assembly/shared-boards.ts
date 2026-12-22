// Dílce společného dílu (A5c, akceptační list 1–6, Rozhodl Code A5c-2) v soustavě dílu z řad kusů (rows.ts).
// Klíč `gen` začíná „shared:“ – takové dílce se po změně kusů přepočtou, zamčené zůstanou. Deska jde po
// řadách (v rohu ji má první z nich), svislé desky a sokl po obvodu s pokosy v rozích.
import type { BoardRole } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import { edgeRuns, type EdgeUse, type Run } from './edge-runs.ts';
import type { PlinthLayout } from './plinth-layout.ts';
import { rowOutline, type OutlineEdge } from './row-outline.ts';
import { across, reach, type Rect, type RowSide } from './row-sides.ts';
import { coverRects } from './row-covers.ts';
import { endSide, type AssemblyRows } from './rows.ts';
import { flatBoard, rowKey, runBoard, span, type GenBoard } from './run-boards.ts';
import type { SharedBox } from './shared-box.ts';
import { paramsOf } from './shared-params.ts';
import { PLINTH_FALLBACK, type SharedBinding } from './types.ts';

export type { GenBoard } from './run-boards.ts';

export interface BoardsInput {
  readonly rows: AssemblyRows;
  /** Obdélníky řad s odsazením začátku a konce. */
  readonly rects: readonly Rect[];
  /** Rozvržení soklu (jen u soklu). */
  readonly plinth: PlinthLayout | null;
  readonly foamId: Id | null;
  /** Vazba sedáku téže sestavy (pro výšku opěráku). */
  readonly seat: SharedBinding | null;
}

type Pick = 'front' | 'back';

/** Kusy po čelech (nebo zádech) řad; záda jdou v rohu i po konci řady, který je součástí zad linky. */
function runsAlong(
  i: BoardsInput,
  pick: Pick,
  o: Omit<EdgeUse, 'group'>,
  z: (b: SharedBox) => string,
): Run[] {
  const { rows } = i.rows;
  const loops = rowOutline(rows.map((r, k) => ({ turn: r.turn, rect: i.rects[k] as Rect })));
  const inCorner = (e: OutlineEdge) =>
    (e.side === 'left' || e.side === 'right') && !!rows[e.row]?.corner[e.side];
  const has = (e: OutlineEdge) => e.side === pick || (pick === 'back' && inCorner(e));
  return edgeRuns(loops, (e) =>
    has(e) ? { ...o, group: z((rows[e.row] as (typeof rows)[number]).box) } : null,
  );
}

const boxOfRun = (i: BoardsInput, r: Run): SharedBox =>
  (i.rows.rows[r.edges[0]?.row ?? 0] as AssemblyRows['rows'][number]).box;

const rowOfRun = (r: Run) => r.edges[0]?.row ?? 0;
/** Pořadí kusů soklu v řadě (seznam dílců, označení). */
const SIDE_ORDER: readonly RowSide[] = ['front', 'left', 'right', 'back'];

/** Svislé desky po kusech obvodu, klíče podle pořadí řad. */
function upright(
  i: BoardsInput,
  pick: Pick,
  o: Omit<EdgeUse, 'group'>,
  d: {
    readonly role: BoardRole;
    readonly name: string;
    readonly key: string;
    readonly materialId?: Id | null;
  },
  z: (b: SharedBox) => readonly [number, number],
): GenBoard[] {
  const runs = runsAlong(i, pick, o, (b) => z(b).join('–'));
  return [...runs]
    .sort((p, q) => rowOfRun(p) - rowOfRun(q))
    .map((r, n) => {
      const [z0, z1] = z(boxOfRun(i, r));
      const base = span(d.role, d.name, rowKey(d.key, n));
      return runBoard('materialId' in d ? { ...base, materialId: d.materialId ?? null } : base, r, z0, z1);
    });
}

/** Krycí bok: levý na začátku první řady, pravý na konci poslední; u ostrůvku přes obě řady. */
function endPanel(
  s: SharedBinding,
  i: BoardsInput,
  role: BoardRole,
  name: string,
  floor: boolean,
): GenBoard[] {
  const end = s.face === 'left' ? 'left' : 'right';
  const { rows, start, end: last } = i.rows;
  const k = end === 'left' ? start : last;
  const r = rows[k];
  const rect = i.rects[k];
  if (!r || !rect) return [];
  const t = paramsOf(s).thickness;
  const d = endSide(r, end);
  const twins = rows.flatMap((q, j) => {
    const x = i.rects[j] as Rect;
    const same =
      r.backed && q.backed && q.cluster === r.cluster && Math.abs(reach(x, d) - reach(rect, d)) < 1;
    return same ? [across(x, d)] : [];
  });
  const [a, b] = [across(rect, d), ...twins].reduce((p, q) => [Math.min(p[0], q[0]), Math.max(p[1], q[1])]);
  // Odsazení začátku je u boku vpředu, konce vzadu.
  const ahead = r.turn === 0 || r.turn === 3 ? [s.startOffset, s.endOffset] : [s.endOffset, s.startOffset];
  const out = reach(rect, d) + t;
  const run = {
    out: d,
    face: d === 1 || d === 2 ? out : -out,
    from: a - (ahead[0] as number),
    to: b + (ahead[1] as number),
    thickness: t,
  };
  return [runBoard(span(role, name, s.face), run, floor ? 0 : r.box.z0, r.box.z1)];
}

/** Deska po straně face (vlastní dílec a krycí deska, bok, záda, lišta). */
function faceBoards(s: SharedBinding, i: BoardsInput, name: string, floor = false): GenBoard[] {
  const p = paramsOf(s);
  const t = p.thickness;
  const role = 'panel';
  const d = { role, name, key: s.face } as const;
  const z0 = (b: SharedBox) => (floor ? 0 : b.z0);
  if (s.face === 'top')
    return coverRects(i.rows, i.rects, p.overhang).map((c, n) =>
      flatBoard(span(role, name, rowKey(s.face, n)), c.rect, c.z, t),
    );
  if (s.face === 'bottom')
    return upright(i, 'front', { inset: 0, thickness: t }, d, (b) => [z0(b) - (p.height || t), z0(b)]);
  if (s.face === 'front' || s.face === 'back')
    return upright(i, s.face, { inset: -t, thickness: t }, d, (b) => [z0(b), b.z1]);
  return endPanel(s, i, role, name, floor);
}

/** Sokl přes kusy (akceptační list 2): výška podle nožek / soklu prvního kusu se soklem. */
function plinthBoards(s: SharedBinding, { rows, runs, lead }: PlinthLayout): GenBoard[] {
  const h = paramsOf(s).height || lead || PLINTH_FALLBACK;
  const count = new Map<number, number>();
  const rank = (r: Run) => rowOfRun(r) * 4 + SIDE_ORDER.indexOf(r.edges[0]?.side ?? 'front');
  const list = [...runs].sort((p, q) => rank(p) - rank(q));
  return list.map((r) => {
    const { row, side } = r.edges[0] as OutlineEdge;
    const inRow = rowKey('plinth', row);
    const join = row ? `${inRow}-` : 'plinth-';
    const n = side === 'front' ? (count.get(row) ?? 0) + 1 : 0;
    if (n) count.set(row, n);
    const corner = side !== 'front' && side !== 'back' && !!rows.rows[row]?.corner[side];
    const [name, key] =
      side === 'front'
        ? ['sokl', n > 1 ? `${join}${n}` : inRow]
        : side === 'back' || corner
          ? ['sokl zadní', `${join}b${corner ? side[0] : ''}`]
          : side === 'left'
            ? ['sokl boční levý', `${join}l`]
            : ['sokl boční pravý', `${join}r`];
    return runBoard(span('plinth', name as string, key as string), r, 0, h);
  });
}

/** Horní líc sedáku: kusy + podklad + pěna (opěrák stojí na sedáku). */
export const seatTop = (b: SharedBox, seat: SharedBinding | null): number => {
  const p = paramsOf(seat ?? { ...EMPTY, kind: 'seat' });
  return b.z1 + p.thickness + p.foam;
};

const EMPTY: SharedBinding = {
  assemblyId: '',
  kind: 'custom',
  face: 'top',
  row: 'lower',
  startOffset: 0,
  endOffset: 0,
  params: {},
};

/** Čalouněný sedák a opěrák (akceptační list 6): podklad + pěna; potah a zaoblení R vypíše výpis. */
function upholstery(s: SharedBinding, i: BoardsInput): GenBoard[] {
  const p = paramsOf(s);
  const t = p.thickness;
  if (s.kind === 'seat')
    return coverRects(i.rows, i.rects, p.overhang).flatMap((c, n) => [
      flatBoard(span('carcass', 'sedák – podklad', rowKey('seat-base', n)), c.rect, c.z, t),
      flatBoard(
        { ...span('panel', 'sedák – pěna', rowKey('seat-foam', n)), materialId: i.foamId },
        c.rect,
        c.z + t,
        p.foam,
      ),
    ]);
  const z = (b: SharedBox) => [seatTop(b, i.seat), seatTop(b, i.seat) + p.height] as const;
  const base = { role: 'carcass', name: 'opěrák – podklad', key: 'back-base' } as const;
  const foam = { role: 'panel', name: 'opěrák – pěna', key: 'back-foam', materialId: i.foamId } as const;
  return [
    ...upright(i, 'back', { inset: 0, thickness: t }, base, z),
    ...upright(i, 'back', { inset: t, thickness: p.foam }, foam, z),
  ];
}

/** Klíče bez opakování (dva zadní kusy jedné řady) – podle klíče dílec drží id a úpravy. */
function uniqueKeys(boards: readonly GenBoard[]): GenBoard[] {
  const seen = new Set<string>();
  return boards.map((b) => {
    let gen = b.gen as string;
    for (let n = 2; seen.has(gen); n++) gen = `${b.gen}.${n}`;
    seen.add(gen);
    return gen === b.gen ? b : { ...b, gen };
  });
}

/** Dílce společného dílu v jeho soustavě. */
export const sharedBoards = (s: SharedBinding, name: string, i: BoardsInput): GenBoard[] =>
  uniqueKeys(allBoards(s, name, i));

function allBoards(s: SharedBinding, name: string, i: BoardsInput): GenBoard[] {
  const low = name.toLowerCase();
  if (s.kind === 'plinth') return i.plinth ? plinthBoards(s, i.plinth) : [];
  if (s.kind === 'seat' || s.kind === 'backrest') return upholstery(s, i);
  return faceBoards(s, i, low, s.kind === 'sideCover' || s.kind === 'backCover');
}
