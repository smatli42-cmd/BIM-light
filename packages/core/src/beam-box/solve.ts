// Spočítaný kaslík (navrh-rovny-podhled.md): rozměr z obalu trámů, mezery a obložení, po délce úseky se stejnými
// stranami. Jediné místo, odkud ho bere kresba, řez, 3D, výkaz i IFC (`bodies.ts`).
import { insidePolys } from '../ceiling/segments.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { recentModels } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { zAt } from '../wall-roof/underside.ts';
import { atBox, boxHull, toBox, type BoxHull } from './hull.ts';
import { plainModel } from './plain.ts';
import { boxParts, type BoxPartLength } from './parts.ts';
import {
  beamCells,
  beamReach,
  clippedReach,
  edgeAt,
  evenReach,
  movedSide,
  OUT,
  reachCuts,
  SIDES,
  reachWidths,
  settledReach,
  type BoxReach,
} from './reach.ts';
import { boxWalls, freeSide, inWall, sideAt, type BoxSide, type SideContext } from './sides.ts';
import { boxSurfaces, surfaceAt, typeLayers, type BoxLayer, type BoxSurface } from './surfaces.ts';
import { BOX_GAP, type BeamBox } from './types.ts';

/** Úsek kaslíku po délce osy se stejnými stranami. */
export interface BoxSpan {
  readonly s0: number;
  readonly s1: number;
  readonly left: BoxSide;
  readonly right: BoxSide;
}

export interface BoxSolved {
  readonly box: BeamBox;
  readonly hull: BoxHull;
  /** Obložení od viditelného líce a jeho tloušťka; izolace, která místo nad ním vyplní. */
  readonly layers: readonly BoxLayer[];
  readonly thickness: number;
  readonly fill: Id | null;
  /** Dno (viditelný líc) nad ±0,000 a největší vnější šířka podle trámů a zadání. */
  readonly bottom: number;
  readonly width: number;
  /** Šířky po délce od nejmenší; víc než jedna = ocel nebo trám jen na části délky. */
  readonly widths: readonly number[];
  readonly reach: BoxReach;
  /** Části po délce podle trámů v nich; osa bez trámu žádné nemá. */
  readonly parts: readonly BoxPartLength[];
  readonly spans: readonly BoxSpan[];
  /** Zavřené čelo na začátku a na konci (konec v místnosti, ne ve stěně). */
  readonly caps: { readonly start: boolean; readonly end: boolean };
  /** Rozměr podle trámu bez ručních změn (panel: návrat k „podle trámu“). */
  readonly auto: { readonly width: number; readonly bottom: number | null };
}

/** O kolik níž a výš než trám se podhled hledá (mm). */
const [BELOW, ABOVE] = [300, 1200] as const;
/** Kratší úsek bez podhledu je příčka: kaslík přes ni jde stejně jako vedle ní (mm). */
const GAP = 1200;

/** Skladba obložení: vlastní typ, jinak podle souseda, s vlastními deskami a parozábranou. */
function claddingFor(m: Model, box: BeamBox, near: BoxSurface | null): BoxLayer[] {
  const own = box.typeId ? m.ceilingTypes[box.typeId] : undefined;
  const any = Object.values(m.ceilingTypes)[0];
  const base = own ? typeLayers(m, own) : (near?.layers ?? (any ? typeLayers(m, any) : []));
  const boards = base.filter((l) => l.kind === 'board');
  const [visible] = boards;
  const { boards: b, vapour } = box;
  const plates: readonly BoxLayer[] =
    b && visible ? Array.from({ length: b.count }, () => ({ ...visible, thickness: b.thickness })) : boards;
  const foils = (own ? (near?.layers ?? []) : base).filter((l) => l.kind === 'vapour');
  const foil: readonly BoxLayer[] =
    vapour === undefined ? foils : vapour ? [{ ...vapour, kind: 'vapour' }] : [];
  return [...plates, ...foil];
}

/** Podhled vedle trámu, od kterého se bere skladba: první, na který se po délce narazí. */
function neighbour(m: Model, h: BoxHull, list: readonly BoxSurface[], window: readonly [number, number]) {
  const n = Math.max(4, Math.ceil((h.s1 - h.s0) / 200));
  let slope: BoxSurface | null = null;
  for (let i = 0; i < n; i++)
    for (const x of [h.x0 - 100, h.x1 + 100]) {
      const f = surfaceAt(list, atBox(h.frame, h.s0 + ((i + 0.5) * (h.s1 - h.s0)) / n, x), window);
      if (f?.kind === 'flat') return f;
      slope ??= f;
    }
  return slope;
}

/** Místa po délce, kde se strany mění: hrany podhledů a stěn protnuté podél boků kaslíku. */
function stations(c: SideContext, xs: readonly number[], s0: number, s1: number, steps: readonly number[]) {
  const rings = [
    ...c.surfaces.flatMap((f) => f.polygons.flatMap((p) => [p.outer, ...p.holes])),
    ...c.walls.map((w) => w.ring),
  ];
  const out = rings.flatMap((ring) => {
    const pts = ring.map((p) => toBox(c.frame, p));
    return pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length] ?? p;
      return xs.flatMap((x) => {
        if (p.x > x === q.x > x) return [];
        const s = p.s + ((q.s - p.s) * (x - p.x)) / (q.x - p.x);
        return s > s0 + 0.5 && s < s1 - 0.5 ? [s] : [];
      });
    });
  });
  // Kde šikmina klesající po délce klesne pod dno: dál už je kaslík nad střechou.
  const sunk = c.surfaces.flatMap(({ plane, polygons }) => {
    const fall = plane.a * c.frame.t.x + plane.b * c.frame.t.y;
    if (Math.abs(fall) < 1e-3) return [];
    return xs.flatMap((x) => {
      const s = (c.zb - zAt(plane, atBox(c.frame, 0, x))) / fall;
      return s > s0 + 0.5 && s < s1 - 0.5 && insidePolys(atBox(c.frame, s, x), polygons) ? [s] : [];
    });
  });
  return [s0, ...out, ...sunk, ...steps.filter((s) => s > s0 + 0.05 && s < s1 - 0.05), s1]
    .sort((a, b) => a - b)
    .filter((s, i, l) => !i || s - (l[i - 1] as number) > 0.05);
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
const sameSide = (a: BoxSide, b: BoxSide): boolean =>
  a.join === b.join &&
  a.face === b.face &&
  near(a.x, b.x) &&
  near(a.top, b.top) &&
  near(a.tilt, b.tilt) &&
  near(a.rise ?? 0, b.rise ?? 0) &&
  near(a.from ?? 0, b.from ?? 0) &&
  a.surface?.id === b.surface?.id;

interface Piece {
  readonly s0: number;
  readonly s1: number;
  readonly side: BoxSide | null;
}

/**
 * Kde se v mezeře (tloušťce příčky) strana vymění. Dva rovné podhledy stejně vysoko, z nichž jeden se ke kaslíku
 * protahuje: jde až k druhému, zeď může končit dřív než protažený kus a zbyla by tam díra.
 */
function switchAt(s0: number, s1: number, a: BoxSide, b: BoxSide): number {
  const level = a.join === 'flat' && b.join === 'flat' && Math.abs(a.top - b.top) < 0.5;
  if (!level || (a.from === null) === (b.from === null)) return (s0 + s1) / 2;
  return a.from === null ? s0 : s1;
}

/** Strana po délce: krátká mezera (příčka) převezme sousedy, delší jde bez podhledu. `edge` = hrana kaslíku v místě. */
function filled(
  list: readonly Piece[],
  bare: (s: number) => BoxSide,
  edge: (s: number) => number,
  way: 1 | -1,
) {
  const solid = (p: Piece) => p.side && p.side.join !== 'wall';
  const out: { s0: number; s1: number; side: BoxSide }[] = [];
  const add = (s0: number, s1: number, side: BoxSide) => {
    const last = out.at(-1);
    if (s1 - s0 < 0.01) return;
    if (last && sameSide(last.side, side)) out[out.length - 1] = { ...last, s1 };
    else out.push({ s0, s1, side });
  };
  for (let i = 0; i < list.length;) {
    const p = list[i] as Piece;
    if (solid(p)) {
      add(p.s0, p.s1, p.side as BoxSide);
      i++;
      continue;
    }
    let k = i;
    while (k < list.length && !solid(list[k] as Piece)) k++;
    const [before, after] = [list[i - 1]?.side, list[k]?.side];
    const end = (list[k - 1] as Piece).s1;
    if (end - p.s0 <= GAP && (before || after)) {
      const mid = before && after ? switchAt(p.s0, end, before, after) : before ? end : p.s0;
      // Kaslík se může rozšířit i uvnitř příčky: soused se převezme s hranou, která v tom místě platí.
      const take = (s0: number, s1: number, by: BoxSide, from: number) => {
        if (s1 > s0) add(s0, s1, movedSide(by, edge((s0 + s1) / 2) - edge(from), way));
      };
      for (const q of list.slice(i, k)) {
        if (before) take(q.s0, Math.min(q.s1, mid), before, p.s0 - 0.02);
        if (after) take(Math.max(q.s0, mid), q.s1, after, end + 0.02);
      }
    } else for (const q of list.slice(i, k)) add(q.s0, q.s1, q.side ?? bare((q.s0 + q.s1) / 2));
    i = k;
  }
  return out;
}

/** Úseky levé a pravé strany dohromady. */
function joinSides(l: ReturnType<typeof filled>, r: ReturnType<typeof filled>): BoxSpan[] {
  const cuts = [...new Set([...l, ...r].flatMap((p) => [p.s0, p.s1]))].sort((a, b) => a - b);
  return cuts.slice(1).flatMap((s1, i): BoxSpan[] => {
    const s0 = cuts[i] as number;
    const at = (list: typeof l) => list.find((p) => p.s0 <= s0 + 0.001 && p.s1 >= s1 - 0.001)?.side;
    const [left, right] = [at(l), at(r)];
    return left && right && s1 - s0 > 0.01 ? [{ s0, s1, left, right }] : [];
  });
}

/** Protíná tu dno šikminu? */
const sunkAt = (c: SideContext, p: Vec2): boolean =>
  c.surfaces.some(
    (f) => f.kind === 'slope' && Math.abs(zAt(f.plane, p) - c.zb) < 2 && insidePolys(p, f.polygons),
  );

/** Rozsah po délce: od prvního po poslední místo s podhledem; konec mimo stěnu se zavře čelem. */
function lengthOf(c: SideContext, box: BeamBox, h: BoxHull, reach: BoxReach, t: number) {
  const over = box.host.kind === 'axis' ? 0 : BOX_GAP + t;
  const { start, end } = box.ends ?? {};
  const [a, b] = [
    start === undefined ? h.s0 - over : h.s0 + start,
    end === undefined ? h.s1 + over : h.s1 - end,
  ];
  const at = (s: number) => [edgeAt(reach, 'left', s), edgeAt(reach, 'right', s)] as const;
  const beside = SIDES.flatMap((k) => reach[k].map((r) => OUT[k] * (r.by + 2)));
  const list = stations(c, [...new Set(beside)], a, b, reachCuts(reach));
  const under = (least: number) =>
    list.slice(1).filter((s1, i) => {
      const s = (s1 + (list[i] as number)) / 2;
      const [x0, x1] = at(s);
      return [x0 - 2, x1 + 2].some((x) => {
        const p = atBox(c.frame, s, x);
        const f = inWall(c.walls, p, c.zb + 1) ? null : surfaceAt(c.surfaces, p, c.window);
        return !!f && zAt(f.plane, p) > least;
      });
    });
  // Jen kde je dno pod podhledem; kaslík celý nad ním aspoň po jeho délce.
  const visible = under(c.zb - 0.5);
  const seen = visible.length ? visible : under(-Infinity);
  const [first, last] = [seen[0], seen.at(-1)];
  const free = (s: number) => {
    const [x0, x1] = at(s);
    return !inWall(c.walls, atBox(c.frame, s, (x0 + x1) / 2), c.zb + 1);
  };
  // Trám uložený ve stěně: kaslík končí na jejím líci.
  const open = (s: number, way: 1 | -1) => {
    const on = way > 0 ? list : [...list].reverse();
    return on.find((x) => (x - s) * way > -0.01 && free(x + 2 * way)) ?? s;
  };
  const s0 = open(first === undefined ? a : (list[list.indexOf(first) - 1] as number), 1);
  const s1 = open(last ?? b, -1);
  // Konec, který zajel do šikminy, čelo nemá.
  const cap = (s: number, way: 1 | -1) =>
    free(s + 2 * way) && !(visible.length && at(s).some((x) => sunkAt(c, atBox(c.frame, s, x))));
  return { list: list.filter((s) => s >= s0 && s <= s1), caps: { start: cap(s0, -1), end: cap(s1, 1) } };
}

/** Dno bez trámu: hloubka pod podhledem, který má kaslík vedle sebe; pod šikminou se měří uprostřed osy. */
function axisBottom(m: Model, box: BeamBox, h: BoxHull, near0: BoxSurface | null, depth: number): number {
  const s = m.storeys[box.storeyId];
  const mid = atBox(h.frame, (h.s0 + h.s1) / 2, (h.x0 + h.x1) / 2);
  return (near0 ? zAt(near0.plane, mid) : s ? s.elevation + s.height : 0) - depth;
}

/** Kde kaslík je a kam sahá do stran: nejdřív podle trámů, pak s ručně zadanou šířkou částí. */
function extent(c: SideContext, box: BeamBox, h: BoxHull, t: number, edges: readonly [number, number]) {
  const wrap = (gap: number) => (box.host.kind === 'axis' ? 0 : gap + t);
  const wraps = { left: wrap(box.gaps.left), right: wrap(box.gaps.right) };
  const cells = beamCells(h, wraps, BOX_GAP + t);
  const byBeams = cells.length ? beamReach(cells) : evenReach(edges);
  const whole = box.width !== undefined || !cells.length;
  const wanted = whole ? evenReach(edges) : byBeams;
  const range = (r: BoxReach) => {
    const l = lengthOf(c, box, h, r, t);
    return { ...l, s0: l.list[0] ?? h.s0, s1: l.list.at(-1) ?? h.s1 };
  };
  const first = range(wanted);
  const { s0, s1 } = first;
  const auto = settledReach(byBeams, s0, s1);
  const manual = whole ? undefined : box.partWidths;
  const { parts, reach } = boxParts({ cells, raw: byBeams, auto, s0, s1, manual });
  if (!reach) {
    const width = box.width;
    const all = width === undefined ? parts : parts.map((p) => ({ ...p, width, manual: true }));
    return { ...first, parts: all, reach: whole ? settledReach(wanted, s0, s1) : auto };
  }
  const own = range(reach);
  return { ...own, parts, reach: clippedReach(reach, own.s0, own.s1) };
}

/** Kaslík s dopočtenými údaji i pro záznam, který v modelu ještě není (náhled nástroje). */
export function solveBox(whole: Model, box: BeamBox): BoxSolved | null {
  const m = plainModel(whole);
  const h = boxHull(m, box);
  if (!h) return null;
  const ground = m.storeys[box.storeyId]?.elevation ?? 0;
  const surfaces = boxSurfaces(m, box.status);
  const window: [number, number] =
    h.z0 === null ? [ground + 1500, ground + 6000] : [h.z0 - BELOW, (h.z1 ?? h.z0) + ABOVE];
  const beside = neighbour(m, h, surfaces, window);
  const layers = claddingFor(m, box, beside);
  const t = layers.reduce((a, l) => a + l.thickness, 0);
  const axis = box.host.kind === 'axis' ? box.host : null;
  const wrap = (gap: number) => (axis ? 0 : gap + t);
  const [e0, e1] = [h.x0 - wrap(box.gaps.left), h.x1 + wrap(box.gaps.right)];
  const auto = {
    width: e1 - e0,
    bottom: axis ? axisBottom(m, box, h, beside, axis.depth) : (h.z0 as number) - box.gaps.bottom - t,
  };
  const width = box.width ?? auto.width;
  const more = (width - auto.width) / 2;
  const zb = box.bottom === undefined ? auto.bottom : ground + box.bottom;
  const c: SideContext = {
    ...{ frame: h.frame, surfaces, walls: boxWalls(m, box.status), zb, window },
    alone: Math.max(h.z1 ?? zb + (axis?.depth ?? 0), zb + t),
  };
  const { list, caps, reach, parts } = extent(c, box, h, t, [e0 - more, e1 + more]);
  const along = (key: 'left' | 'right') => {
    const [out, edge] = [OUT[key], (s: number) => edgeAt(reach, key, s)];
    const wish = { face: box.faces[key], upTo: box.upTo?.[key] ?? 'ceiling' } as const;
    return filled(
      list.slice(1).map((s1, i) => {
        const s0 = list[i] as number;
        return { s0, s1, side: sideAt(c, (s0 + s1) / 2, edge((s0 + s1) / 2), out, wish) };
      }),
      (s) => freeSide(edge(s), c.alone, wish.face),
      edge,
      out,
    );
  };
  const spans = joinSides(along('left'), along('right'));
  const single = box.width !== undefined || (h.parts.length < 2 && !parts.some((p) => p.manual));
  const widths = single ? [width] : reachWidths({ spans, reach }, parts);
  const fill = spans.length ? (beside?.fill ?? null) : null;
  const size = { bottom: zb, width: widths.at(-1) ?? width, widths, reach, parts };
  return { box, hull: h, layers, thickness: t, fill, ...size, spans, caps, auto };
}

const known = recentModels<BoxSolved | null>();

export function solvedBox(m: Model, id: Id): BoxSolved | null {
  const box = m.beamBoxes[id];
  if (!box) return null;
  const byId = known(m);
  let s = byId.get(id);
  if (s === undefined) byId.set(id, (s = solveBox(m, box)));
  return s;
}

export const solvedBoxes = (m: Model): BoxSolved[] =>
  Object.keys(m.beamBoxes).flatMap((id) => solvedBox(m, id) ?? []);
