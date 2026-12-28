// Automatické kóty výkresu sestavy z více skříní (fronta-nalezu VK2712-1; truhlářský výkres kuchyňské linky): společné
// řady vně celku. Vodorovně dílce, skříně a celek dole, horní skříňky nahoře, jen když se liší; svisle sloupce vlevo
// a vpravo, stejná míra jednou. Kóty jsou tytéž generované kóty skříně (section-dims.ts): každá patří jedné skříni
// a smaže se jejím `hiddenDims`; nic se neukládá (základ 4).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pieceSheetBox } from '../piece-drawing/sheet-box.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { assemblyPieces, type AssemblyPiece } from './assembly-pieces.ts';
import type { SheetRect } from './section-chains.ts';
import { CABINET_DIM_ROW_MM } from './section-rects.ts';
import { edges, pairSides, rowsOf, sameSpan, segmentsOf, type Segment, type Stretch } from './shared-rows.ts';
import type { Cabinet } from './types.ts';

export type SheetEdge = 'bottom' | 'top' | 'left' | 'right';

/** Kóta společné řady: skříň, které patří, a co `CabinetAutoDim`. */
export interface AssemblyDim {
  readonly cabinetId: Id;
  readonly key: string;
  readonly a: { readonly x: number; readonly y: number };
  readonly b: { readonly x: number; readonly y: number };
  readonly vertical: boolean;
  readonly text: string | null;
}

type Rows = Readonly<Record<SheetEdge, readonly (readonly Segment[])[]>>;
type Axis = 'š' | 'v';

const span = (r: SheetRect, axis: Axis): number[] => edges(axis === 'š' ? [r.u0, r.u1] : [r.z0, r.z1]);

/** Rozměr skříně po ose: týž klíč jako celková kóta skříně samotné. */
const size = (p: AssemblyPiece, axis: Axis): Stretch => ({
  ...{ id: p.id, stops: span(p.box, axis) },
  keyOf: () => `${p.side}:celková-${axis}/0`,
});

/** Jen úseky, které výkres ještě nemá; `whole` = řada se vynechá jen celá, neděravá. */
function fresh(segs: readonly Segment[], seen: Segment[], whole: boolean): Segment[] {
  const left = segs.filter((s) => {
    const old = seen.some((q) => sameSpan(q, s));
    if (!old) seen.push(s);
    return !old;
  });
  return whole && left.length ? [...segs] : left;
}

const filled = (rows: readonly (readonly Segment[])[]) => rows.filter((r) => r.length);

interface Level {
  readonly view: string;
  readonly lead: Id;
  readonly chains: boolean;
  readonly total: Segment;
  readonly loose: (axis: Axis, upper: boolean | null) => Stretch[];
}

/** Délka horní řady, když ji výkres ještě nemá (ZN2812-3). */
function upperTotal(pieces: readonly AssemblyPiece[], l: Level, seen: Segment[]): Segment[] {
  const list = pieces.filter((p) => p.upper);
  const lead = list[0];
  if (!lead || list.length < 2) return [];
  const all = edges(list.flatMap((p) => span(p.box, 'š')));
  const whole = { a: all[0] as number, b: all.at(-1) as number, text: null };
  return fresh([{ ...whole, id: lead.id, key: `${l.view}:horní-š/0` }], seen, true);
}

/** Vodorovné řady: dole spodní skříně a celek, nahoře horní, když jejich míry dole nejsou. */
function acrossRows(pieces: readonly AssemblyPiece[], l: Level): Pick<Rows, 'bottom' | 'top'> {
  const seen: Segment[] = [l.total];
  const group = (upper: boolean) => {
    const list = pieces.filter((p) => p.upper === upper);
    const rows = (of: (p: AssemblyPiece) => Stretch, name: string) =>
      rowsOf(list.map(of)).map((row, i) => ({
        row,
        segs: segmentsOf(row, i ? [] : l.loose('š', upper), `${l.view}:mezera-${name}`, l.lead),
      }));
    const sizes = rows((p) => size(p, 'š'), 'skříně-š').map((x) => fresh(x.segs, seen, true));
    const parts = l.chains ? rows((p) => p.across, 'dílce-š') : [];
    const thin = parts.map(({ row, segs }) => pairSides(fresh(segs, seen, true), row, `${l.view}:boky-š`));
    return filled([...thin, ...sizes]);
  };
  return { bottom: [...group(false), [l.total]], top: filled([...group(true), upperTotal(pieces, l, seen)]) };
}

/** Svislé sloupce po stranách celku: první sloupec skříní a celek vlevo, ostatní blíž ke své skříni. */
function upColumns(pieces: readonly AssemblyPiece[], l: Level, mid: number): Pick<Rows, 'left' | 'right'> {
  const seen: Segment[] = [l.total];
  const out: Record<'left' | 'right', Segment[][]> = { left: [], right: [] };
  const center = new Map(pieces.map((p) => [p.id, (p.box.u0 + p.box.u1) / 2]));
  const add = (list: readonly Stretch[], name: string) => {
    const made: Record<'left' | 'right', Segment[][]> = { left: [], right: [] };
    rowsOf(list).forEach((row, i) => {
      const segs = segmentsOf(row, i ? [] : l.loose('v', null), `${l.view}:mezera-${name}`, l.lead);
      const at = i ? (center.get(row[0]?.id ?? '') ?? 0) : -Infinity;
      made[at > mid ? 'right' : 'left'].push(pairSides(fresh(segs, seen, false), row, `${l.view}:boky-v`));
    });
    // Zevnitř ven: dílce, čela, skříně, celek.
    out.left.unshift(...filled(made.left).map((r) => [...r]));
    out.right.unshift(...filled(made.right).map((r) => [...r]));
  };
  add(pieces.map((p) => size(p, 'v')), 'skříně-v'); // prettier-ignore
  if (l.chains) {
    add(pieces.flatMap((p) => p.fronts), 'čela-v'); // prettier-ignore
    add(pieces.map((p) => p.up), 'dílce-v'); // prettier-ignore
  }
  return { left: [...out.left, [l.total]], right: out.right };
}

/** Celková míra přes skříně, desky a společné díly. */
function totalOf(boxes: readonly SheetRect[], lead: Id, axis: Axis, view: string): Segment {
  const all = edges(boxes.flatMap((r) => span(r, axis)));
  const [a, b] = [all[0] as number, all.at(-1) as number];
  return { a, b, id: lead, key: `${view}:sestava-${axis}/0`, text: null };
}

/** Řady kót výkresu sestavy podle stran, od kresby ven; null = pohled žádnou skříň rovně neukazuje. */
function assemblyRows(m: Model, s: Section, f: SectionFrame, cabinets: readonly Cabinet[]): Rows | null {
  const { pieces, loose } = assemblyPieces(m, s, f, cabinets);
  const lead = cabinets.find((c) => pieces.some((p) => p.id === c.id))?.id;
  if (!lead) return null;
  const view = s.piece?.side ?? '';
  const boxes = [...pieces, ...loose].map((p) => p.box);
  const level = (axis: Axis): Level => ({
    ...{ view, lead, chains: s.cabinetChains ?? false, total: totalOf(boxes, lead, axis, view) },
    loose: (on, upper) =>
      loose
        .filter((x) => upper === null || x.upper === upper)
        .map((x) => ({ id: x.id, stops: span(x.box, on), loose: true, keyOf: () => '' })),
  });
  const wide = level('š');
  return {
    ...acrossRows(pieces, wide),
    ...upColumns(pieces, level('v'), (wide.total.a + wide.total.b) / 2),
  };
}

const EDGES: readonly SheetEdge[] = ['bottom', 'top', 'left', 'right'];

/** Kolik řad kót leží na které straně celku (značky řezů končí až za nimi). */
export function assemblyRowCount(
  m: Model,
  s: Section,
  f: SectionFrame,
  cabinets: readonly Cabinet[],
): Readonly<Record<SheetEdge, number>> {
  const rows = assemblyRows(m, s, f, cabinets);
  const n = (e: SheetEdge) => rows?.[e].length ?? 0;
  return { bottom: n('bottom'), top: n('top'), left: n('left'), right: n('right') };
}

/** Kóty společných řad výkresu sestavy i se smazanými (`hiddenDims` odečte kresba). */
export function assemblyAutoDims(
  m: Model,
  s: Section,
  f: SectionFrame,
  cabinets: readonly Cabinet[],
): AssemblyDim[] {
  const rows = assemblyRows(m, s, f, cabinets);
  const box = rows && pieceSheetBox(m, s, f);
  if (!rows || !box) return [];
  const used = new Map<string, number>();
  const once = (x: Segment) => {
    const id = `${x.id}/${x.key}`;
    const n = used.get(id) ?? 0;
    used.set(id, n + 1);
    return n ? `${x.key}-${n}` : x.key;
  };
  const line = { bottom: box.z0, top: box.z1, left: box.u0, right: box.u1 };
  return EDGES.flatMap((edge) =>
    rows[edge].flatMap((row, i) => {
      const out = edge === 'bottom' || edge === 'left' ? -1 : 1;
      const at = line[edge] + out * (i + 1) * CABINET_DIM_ROW_MM * s.scale;
      const vertical = edge === 'left' || edge === 'right';
      const p = (t: number) => (vertical ? { x: at, y: t } : { x: t, y: at });
      return row.map((x) => ({
        ...{ cabinetId: x.id, key: once(x), a: p(x.a), b: p(x.b), vertical, text: x.text },
      }));
    }),
  );
}
