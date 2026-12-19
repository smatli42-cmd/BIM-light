// Čištění listu (navrh-pdf-podklad 4.3): duplicity, souosé úseky, rozsekané čárkované čáry, oblouky
// a spojení navazujících kusů. Každý krok jde vypnout; hlášení říká, kolik čeho ubylo nebo vzniklo.
import type { Vec2 } from '../geometry/vec.ts';
import { bulgeOf } from './arcs.ts';
import { shapeOfChain, type Shape } from './chain.ts';
import { collinearRows, rowPoint, type Row } from './collinear.ts';
import { findDashedArcs, type ArcPrim } from './dash-arcs.ts';
import { findDashes } from './dashes.ts';
import { PointGrid } from './grid.ts';
import { chains, type JoinSeg } from './join.ts';
import { dedupe, explode, styleKey, type Prim } from './prims.ts';
import { fixAccents } from './text-accents.ts';
import { joinTexts } from './text-join.ts';
import type { CleanOptions, RawLayer, RawSheet, RefItem, RefSheet, RefStyle } from './types.ts';

/** Výchozí tolerance čištění: 0,05 mm papíru (1,25 mm ve skutečnosti při 1:25). */
export const REF_TOL = 0.05;

/** Bez hladin ze zdroje se hladinou stává barva (Rozhodl Code 7). */
export const colorLayer = (color: string): string => `barva ${color}`;

type Draft = { s: RefStyle; shape: Shape | { kind: 'curve'; a: Vec2; c1: Vec2; c2: Vec2; b: Vec2 } };

/** Úseky řad (po slučování) jako úsečky. */
function rowLines(rows: readonly Row[]) {
  return rows.flatMap((r) => r.pieces.map((p) => ({ s: r.s, a: rowPoint(r, p.t0), b: rowPoint(r, p.t1) })));
}

/** Mřížka všech koncových bodů (pro volné konce čárek). */
function endGrid(rows: readonly Row[], others: readonly Prim[], tol: number) {
  const g = new PointGrid<number>(Math.max(tol * 2, 1e-3));
  for (const l of rowLines(rows)) {
    g.add(l.a, 1);
    g.add(l.b, 1);
  }
  for (const p of others) {
    g.add(p.a, 1);
    g.add(p.b, 1);
  }
  return g;
}

/** Úsečky a oblouky po vzhledech → řetězy → tvary. */
function joinAll(segs: { s: RefStyle; seg: JoinSeg }[], tol: number, opt: CleanOptions) {
  const byStyle = new Map<string, { s: RefStyle; segs: JoinSeg[] }>();
  for (const x of segs) {
    const k = styleKey(x.s);
    const g = byStyle.get(k);
    if (g) g.segs.push(x.seg);
    else byStyle.set(k, { s: x.s, segs: [x.seg] });
  }
  const drafts: Draft[] = [];
  let arcsFromLines = 0;
  let circles = 0;
  let joined = 0;
  for (const g of byStyle.values()) {
    const list =
      opt.join === false
        ? g.segs.map((s) => ({ points: [s.a, s.b], bulges: [s.bulge], closed: false }))
        : chains(g.segs, tol);
    for (const ch of list) {
      const r = shapeOfChain(ch, tol, opt.arcs !== false);
      drafts.push({ s: g.s, shape: r.shape });
      arcsFromLines += r.arcsFromLines;
      if (r.circle) circles++;
      joined += ch.bulges.length - 1;
    }
  }
  return { drafts, arcsFromLines, circles, joined };
}

/** Seznam hladin: ze zdroje a navíc ty, které položky používají. */
function layerList(raw: RawSheet, used: Iterable<string>): RawLayer[] {
  const out = [...raw.layers];
  const known = new Set(out.map((l) => l.name));
  for (const name of used) {
    if (known.has(name)) continue;
    known.add(name);
    out.push({ name, visible: true });
  }
  return out;
}

function toItem(d: Draft, id: number): RefItem {
  return { ...d.s, id, ...d.shape } as RefItem;
}

/** Úsečky: duplicity → souosé řady → čárkované; vrací úseky pro spojování a ostatní primitiva. */
function lineStage(prims: readonly Prim[], tol: number, opt: CleanOptions) {
  const dd = opt.duplicates === false ? { prims, duplicates: 0 } : dedupe([...prims], tol);
  const lines = dd.prims.filter((p) => p.kind === 'line');
  const others = dd.prims.filter((p) => p.kind !== 'line');
  const cr =
    opt.merge === false ? { rows: lines.map((l) => toRow(l)), merged: 0 } : collinearRows(lines, tol);
  const grid = endGrid(cr.rows, others, tol);
  const ds = opt.dashes === false ? { dashed: [], rows: cr.rows, pieces: 0 } : findDashes(cr.rows, grid, tol);
  const arcs = others.filter((p): p is ArcPrim => p.kind === 'arc');
  const da = opt.dashes === false ? { dashed: [], rest: arcs, pieces: 0 } : findDashedArcs(arcs, grid, tol);
  const segs = [
    ...rowLines(ds.rows).map((l) => ({ s: l.s, seg: { a: l.a, b: l.b, bulge: 0 } })),
    ...ds.dashed.map((l) => ({ s: l.s, seg: { a: l.a, b: l.b, bulge: 0 } })),
    ...[...da.rest, ...da.dashed].map((p) => ({ s: p.s, seg: { a: p.a, b: p.b, bulge: bulgeOf(p.sweep) } })),
  ];
  const counts = {
    duplicates: dd.duplicates,
    merged: cr.merged,
    dashed: ds.dashed.length,
    dashPieces: ds.pieces,
    dashedArcs: da.dashed.length,
    dashArcPieces: da.pieces,
  };
  return { segs, others, counts };
}

/** Položky listu: tvary, výplně a texty s pořadovým id. */
function buildItems(
  drafts: readonly Draft[],
  fills: ReturnType<typeof explode>['fills'],
  texts: RawSheet['texts'],
) {
  const items: RefItem[] = drafts.map((d, i) => toItem(d, i + 1));
  for (const f of fills) items.push({ ...f.s, id: items.length + 1, kind: 'fill', points: f.points });
  for (const t of texts) {
    const { str, at, angle, height, width, ...rest } = t;
    const style = { ...rest, width: 0, dash: null };
    items.push({ ...style, id: items.length + 1, kind: 'text', str, at, angle, height, textWidth: width });
  }
  return items;
}

/** Vyčistí list ze zdroje. */
export function cleanSheet(raw: RawSheet, opt: CleanOptions = {}): RefSheet {
  const tol = opt.tol ?? REF_TOL;
  const sourceLayers = raw.layers.length > 0;
  const restyle = <T extends { layer: string; color: string }>(x: T): T =>
    sourceLayers ? x : { ...x, layer: colorLayer(x.color) };
  const ex = explode(raw.paths.map(restyle), tol, opt.arcs !== false);
  const ls = lineStage(ex.prims, tol, opt);
  const jn = joinAll(ls.segs, tol, opt);
  const curves = ls.others.flatMap((p): Draft[] =>
    p.kind === 'curve' ? [{ s: p.s, shape: { kind: 'curve', a: p.a, c1: p.c1, c2: p.c2, b: p.b } }] : [],
  );
  const tj = joinTexts(raw.texts.map(restyle));
  const ta = fixAccents(tj.texts);
  const items = buildItems([...jn.drafts, ...curves], ex.fills, ta.texts);
  const report = {
    segments: ex.segments,
    ...ls.counts,
    arcs: ex.arcs,
    arcsFromLines: jn.arcsFromLines,
    circles: jn.circles,
    joined: opt.join === false ? 0 : jn.joined,
    ...(tj.joined && { textsJoined: tj.joined }),
    ...(ta.fixed && { accentsFixed: ta.fixed }),
  };
  const layers = layerList(raw, new Set(items.map((i) => i.layer)));
  return { size: raw.size, layers, sourceLayers, items, images: raw.images, report };
}

/** Úsečka jako samostatná řada (bez slučování). */
function toRow(l: { s: RefStyle; a: Vec2; b: Vec2 }): Row {
  const L = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
  return {
    s: l.s,
    base: l.a,
    d: { x: (l.b.x - l.a.x) / L, y: (l.b.y - l.a.y) / L },
    pieces: [{ t0: 0, t1: L }],
  };
}
