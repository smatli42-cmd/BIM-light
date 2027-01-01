// Profily po hraně střechy (STAV-strechy P3, akceptační list 5–6; Revit *Fascia* / *Gutter*): čelní prkno
// a okapní žlab jako průřez (s ven od hrany, dz nahoru) protažený po okapu (a u prkna i po štítu). Hrana =
// okraj přesahu v referenční rovině (spodní líc krokví). Sousední hrany se stejným profilem se potkají na
// pokos (průsečík posunutých přímek). Tělesa mají vlastní trojúhelníky čel (`caps`), čela jsou svislá.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { RoofLine } from '../roof/lines.ts';
import { roofGeometry, type RoofGeometry } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { RoofSolid } from '../roof/solids.ts';
import { triangulate } from '../roof/triangulate.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Fascia, Gutter, Roof } from '../roof/types.ts';
import { zOf, type OverlapPair } from '../roof/overlap-cut.ts';
import { clearParts, endedLines, overlapPairs } from '../roof/overlap-zones.ts';
import { roofSoffitSettings } from '../roof-overhang/hollow.ts';
import { hollowBoards } from './hollow-boards.ts';
import { joinedPairs, onJoinedEdge } from './joined.ts';
import { openRoofLines } from './open-lines.ts';

/** Těleso profilu: `bottom` = průřez na začátku hrany, `top` = na konci (stejné pořadí vrcholů). */
export interface EdgeProfileSolid extends RoofSolid {
  readonly profile: 'fascia' | 'gutter';
  readonly edge: 'eave' | 'gable';
  /** Délka po hraně (mm, 3D). */
  readonly length: number;
  /** Trojúhelníky čel (indexy do `bottom` / `top`). */
  readonly caps: readonly [number, number, number][];
  /** Čelo na začátku / konci je jen spoj s dalším kusem téže hrany (nekreslí se). */
  readonly seams?: readonly [boolean, boolean];
  /** Čelo dutého bedněného okapu: rozvinutá šířka (mm) do výkazu. */
  readonly girth?: number;
}

/** Tloušťka plechu žlabu (mm). */
const SHEET = 1;
const ARC = 12;

/** Průřez prkna (s, dz): vnitřní líc v čele, spodek o podbití níž. */
export const fasciaSection = (f: Fascia, soffit: number): Vec2[] => [
  { x: 0, y: -soffit },
  { x: f.thickness, y: -soffit },
  { x: f.thickness, y: f.height - soffit },
  { x: 0, y: f.height - soffit },
];

/** Průřez žlabu (s, dz): horní okraj ve výšce `rim`, vnitřní okraj v `s0`; plech 1 mm. */
export function gutterSection(g: Gutter, s0: number, rim: number): Vec2[] {
  const w = g.size;
  if (g.shape === 'box') {
    const h = 0.7 * w;
    return [
      { x: s0, y: rim },
      { x: s0, y: rim - h },
      { x: s0 + w, y: rim - h },
      { x: s0 + w, y: rim },
      { x: s0 + w - SHEET, y: rim },
      { x: s0 + w - SHEET, y: rim - h + SHEET },
      { x: s0 + SHEET, y: rim - h + SHEET },
      { x: s0 + SHEET, y: rim },
    ];
  }
  const r = w / 2;
  const c = s0 + r;
  const arc = (rad: number, rev: boolean) =>
    Array.from({ length: ARC + 1 }, (_, k) => {
      const t = Math.PI + (Math.PI * (rev ? ARC - k : k)) / ARC;
      return { x: c + rad * Math.cos(t), y: rim + rad * Math.sin(t) };
    });
  return [...arc(r, false), ...arc(r - SHEET, true)];
}

interface Run {
  readonly line: RoofLine;
  /** Vodorovný směr ven od střechy. */
  readonly out: Vec2;
  readonly plane: number;
  /** Krytina nižší střechy, na kterou prkno shora dosedne (přesah štítu, fronta R2812-7). */
  readonly onto?: OverlapPair;
  readonly seams?: readonly [boolean, boolean];
}

type Tri = [number, number, number];

const key = (p: Vec3) => `${Math.round(p.x)}|${Math.round(p.y)}|${Math.round(p.z)}`;

/** Okapy a štíty s vodorovným směrem ven (vpravo od hrany); napojená hrana vikýře se vynechá. */
export function edgeRuns(roof: Roof, geo: RoofGeometry): Run[] {
  return geo.lines.flatMap((line) => {
    if ((line.kind !== 'eave' && line.kind !== 'gable') || line.abut) return [];
    const plane = line.planes[0] as number;
    if (onJoinedEdge(roof, geo, line)) return [];
    const dx = line.b.x - line.a.x;
    const dy = line.b.y - line.a.y;
    if (Math.hypot(dx, dy) < 1) return [];
    return [{ line, out: outward(line), plane }];
  });
}

/** Vodorovný směr ven od střechy (vpravo od hrany). */
function outward({ a, b }: RoofLine): Vec2 {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
}

/** Prkno nad nižší střechou: kde by leželo v její krytině, dosedne na ni zdola; celé pod ní není (R2812-7). */
function boardRuns(r: Run, pairs: readonly OverlapPair[], section: Vec2[]): Run[] {
  return pairs.reduce<Run[]>(
    (runs, o) =>
      runs.flatMap((x) => {
        const parts = clearParts(o, x.line, x.out, section);
        const goes = (i: number, old = false) => (parts[i] ? parts[i][1] !== 'under' : old);
        return parts.flatMap(([line, c], i): Run[] => {
          if (c === 'under') return [];
          const seams = [goes(i - 1, x.seams?.[0]), goes(i + 1, x.seams?.[1])] as const;
          return [{ ...x, line, seams, ...(c === 'partly' && { onto: o }) }];
        });
      }),
    [r],
  );
}

/** Posun bodu o s ven: na konci, kde se hrana potká s jinou hranou stejného profilu, na pokos. */
function miters(runs: readonly Run[]): Map<string, Vec2>[] {
  const ends = new Map<string, Vec2[]>();
  for (const r of runs)
    for (const p of [r.line.a, r.line.b]) ends.set(key(p), [...(ends.get(key(p)) ?? []), r.out]);
  return runs.map((r) => {
    const m = new Map<string, Vec2>();
    for (const p of [r.line.a, r.line.b]) {
      const outs = ends.get(key(p)) ?? [];
      const [o1, o2] = outs as [Vec2, Vec2];
      const d = 1 + o1.x * (o2?.x ?? 0) + o1.y * (o2?.y ?? 0);
      m.set(key(p), outs.length === 2 && d > 0.05 ? { x: (o1.x + o2.x) / d, y: (o1.y + o2.y) / d } : r.out);
    }
    return m;
  });
}

/** Protáhne průřez po hraně; `end` = průřez na konci (bez něj stejný jako na začátku). */
function sweep(
  roof: Roof,
  r: Run,
  at: Map<string, Vec2>,
  section: Vec2[],
  s: Partial<EdgeProfileSolid>,
  end = section,
) {
  const place = (ring: Vec2[], p: Vec3) => {
    const m = at.get(key(p)) ?? r.out;
    return ring.map((q) => {
      const v = { x: p.x + m.x * q.x, y: p.y + m.y * q.x, z: p.z + q.y };
      return r.onto ? { ...v, z: Math.max(v.z, zOf(r.onto.top, v)) } : v;
    });
  };
  // Pořadí průřezu tak, aby čelo na konci mířilo po směru hrany (boky i čela pak mají normály ven):
  // v rovině (ven, nahoru) při pohledu proti směru hrany jde průřez proti směru hodinových ručiček.
  const u = { x: r.line.b.x - r.line.a.x, y: r.line.b.y - r.line.a.y };
  const ccw = r.out.x * u.y - r.out.y * u.x < 0;
  const turn = (q: Vec2[]) => (signedArea(q) > 0 === ccw ? q : [...q].reverse());
  const ring = turn(section);
  const bottom = place(ring, r.line.a);
  const top = place(turn(end), r.line.b);
  // triangulate vrací trojúhelníky vždy proti směru hodin; čela musí mít točení průřezu.
  const caps = triangulate(ring).map(([x, y, z]) => (signedArea(ring) > 0 ? [x, y, z] : [x, z, y]) as Tri);
  const { a: la, b: lb } = r.line;
  return {
    elementId: roof.id,
    core: false,
    plane: r.plane,
    edge: r.line.kind as 'eave' | 'gable',
    length: Math.hypot(lb.x - la.x, lb.y - la.y, lb.z - la.z),
    bottom,
    top,
    caps,
    ...(r.seams?.some(Boolean) && { seams: r.seams }),
    ...s,
  } as EdgeProfileSolid;
}

/** Čelní prkno a žlab střechy podle typu (prázdné, když typ profily nemá). */
export function roofEdgeSolids(model: Model, roof: Roof, geometry?: RoofGeometry): EdgeProfileSolid[] {
  const t = model.roofTypes[roof.typeId];
  const { fascia, gutter } = t?.edgeProfiles ?? { fascia: null, gutter: null };
  const o = roofSoffitSettings(model, roof);
  const hollow = o.eave?.placement === 'hollow' ? o.eave : null;
  if (!fascia && !gutter && !hollow) return [];
  const geo = geometry ?? roofGeometry(model, roof);
  const pairs = overlapPairs(model, roof, geo);
  const lines = openRoofLines(model, roof, endedLines(pairs, geo.lines));
  const runs = edgeRuns(roof, { ...geo, lines });
  const under = [...pairs, ...joinedPairs(model, roof)];
  const out: EdgeProfileSolid[] = [];
  const boards = runs.flatMap((r): Board[] => {
    const own = fascia && (r.line.kind === 'eave' || fascia.edges === 'eave-gable') ? fascia : null;
    const soffit = (r.line.kind === 'eave' ? o.eave : o.gable)?.thickness ?? 0;
    const parts = hollow && hollowBoards(model, roof, geo, r.line, { fascia: own, soffit });
    if (parts)
      return parts.flatMap(({ line, sections: [a, b], materialId, girth }) => {
        const look = { ...boardPart(materialId), ...(girth && { girth }) };
        return boardRuns({ ...r, line }, under, a).map((run) => ({ run, a, b, look }));
      });
    if (!own) return [];
    const a = fasciaSection(own, soffit);
    return boardRuns(r, under, a).map((run) => ({ run, a, b: a, look: boardPart(own.materialId) }));
  });
  const corners = miters(boards.map((x) => x.run));
  boards.forEach((x, i) => out.push(sweep(roof, x.run, corners[i] ?? new Map(), x.a, x.look, x.b)));
  if (gutter) {
    const own = runs.filter((r) => r.line.kind === 'eave');
    const at = miters(own);
    const rim = gutterRim(model, roof);
    own.forEach((r, i) => {
      const plane = geo.planes.find((p) => p.edge === r.plane);
      const sec = plane ? 1 / plane.normal.z : 1;
      const section = gutterSection(gutter, (hollow ?? fascia)?.thickness ?? 0, rim * sec);
      out.push(sweep(roof, r, at[i] ?? new Map(), section, gutterPart(gutter)));
    });
  }
  return out;
}

/** Kus čela: prkno typu, nebo čelo dutého okapu (průřez se po hraně může měnit). */
interface Board {
  readonly run: Run;
  readonly a: Vec2[];
  readonly b: Vec2[];
  readonly look: Partial<EdgeProfileSolid>;
}
const boardPart = (materialId: string) => ({ materialId, profile: 'fascia' as const, layer: -2 });
const gutterPart = (g: Gutter) => ({ materialId: g.materialId, profile: 'gutter' as const, layer: -3 });

/** Horní okraj žlabu: horní líc nosné vrstvy (krokví) nad referenční rovinou, kolmo (mm). */
function gutterRim(model: Model, roof: Roof): number {
  const layers = roofLayers(model, roof);
  const D = roofLayerOffsets(layers);
  const core = layers.findIndex((l) => l.function === 'core');
  return core < 0 ? 0 : (D[core + 1] ?? 0);
}
