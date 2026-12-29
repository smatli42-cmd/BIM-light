// Kontrola odvodnění ploché střechy (STAV-plocha-strecha P3, akceptační list 3–7; návrh 2.1 a 3): počet
// vpustí a přepad, odstup vpusti od atiky a prostupu, plocha k vpusti, spád ploch a úžlabí, přepad nad
// vytažením hydroizolace. Hranice jsou v projektu (`project.drainageRules`). Varují, nebrání.
import { nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { isMain } from '../fixture/main.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { parapetEdges, slabUpturn, type ParapetEdge } from '../parapet/find.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { area, centroid, insidePolygon } from './convex.ts';
import { creases } from './creases.ts';
import { levelThickness, slabDrainSurface, slabDrains, slabTopAt } from './slab.ts';
import { DEFAULT_DRAINAGE_RULES, type Drain, type DrainageRules } from './types.ts';

export type DrainageCheckKind =
  'drainCount' | 'drainEdge' | 'drainArea' | 'slope' | 'valley' | 'scupper' | 'levelShort';

export interface DrainageIssue {
  readonly kind: DrainageCheckKind;
  /** Dotčené prvky: deska střechy, u přepadu atika. */
  readonly wallIds: readonly Id[];
  readonly at: Vec2;
  readonly message: string;
}

export const drainageRules = (model: Model): DrainageRules => ({
  ...DEFAULT_DRAINAGE_RULES,
  ...model.project.drainageRules,
});

const mm = (v: number) => `${Math.round(v)} mm`;
const pct = (v: number) => `${String(Math.round(v * 100) / 100).replace('.', ',')} %`;

/** Značka vpusti: název typu, jinak V a pořadí v desce. */
export const drainLabel = (model: Model, d: Drain, i: number) =>
  (d.typeId && model.drainTypes[d.typeId]?.name) || `V${i + 1}`;

/** DN vpusti: z typu, jinak vlastní. */
export const drainDiameter = (model: Model, d: Drain) =>
  (d.typeId && model.drainTypes[d.typeId]?.diameter) || d.diameter;

/** Přepady (otvory s chrličem) v atikách střechy. */
export function slabScuppers(model: Model, slab: Slab): Opening[] {
  const walls = new Set(parapetEdges(model, slab).map((e) => e.wall.id));
  return Object.values(model.openings).filter((o) => o.scupper && walls.has(o.hostId));
}

const segDist = (p: Vec2, a: Vec2, b: Vec2) => nearestOnPath({ kind: 'line', start: a, end: b }, p).distance;

/** Otvory a ostrovy desky (obrysy). */
const holesOf = (model: Model, slab: Slab): (readonly Vec2[])[] => [
  ...(slab.holes ?? []),
  ...Object.values(model.slabOpenings)
    .filter((o) => o.hostIds.includes(slab.id))
    .map((o) => o.outline),
];

/** Hrany, od kterých má vpusť odstup: atiky, ostrovy desky, otvory v desce. */
function obstacles(model: Model, slab: Slab, edges: readonly ParapetEdge[]): [Vec2, Vec2][] {
  const ring = (r: readonly Vec2[]) => r.map((p, i) => [p, r[(i + 1) % r.length] as Vec2] as [Vec2, Vec2]);
  return [...edges.map((e) => [e.a, e.b] as [Vec2, Vec2]), ...holesOf(model, slab).flatMap(ring)];
}

function countIssues(model: Model, slab: Slab, drains: readonly Drain[], at: Vec2): DrainageIssue[] {
  if (slab.drainage?.mode !== 'drains' || drains.length >= 2 || slabScuppers(model, slab).length) return [];
  const n = drains.length === 1 ? 'Jen 1 vpusť' : 'Žádná vpusť';
  return [{ kind: 'drainCount', wallIds: [slab.id], at, message: `${n} a žádný pojistný přepad` }];
}

function edgeIssues(model: Model, slab: Slab, drains: readonly Drain[], edges: readonly ParapetEdge[]) {
  const r = drainageRules(model);
  const segs = obstacles(model, slab, edges);
  return drains.flatMap((d, i): DrainageIssue[] => {
    const dist = Math.min(...segs.map(([a, b]) => segDist(d.point, a, b)));
    if (!(dist < r.clearance - 0.5)) return [];
    const message = `Vpusť ${drainLabel(model, d, i)} je ${mm(dist)} od atiky nebo prostupu – má být aspoň ${mm(r.clearance)}`;
    return [{ kind: 'drainEdge', wallIds: [slab.id], at: d.point, message }];
  });
}

function areaIssues(model: Model, slab: Slab, drains: readonly Drain[]): DrainageIssue[] {
  const s = slabDrainSurface(model, slab);
  if (!s || slab.drainage?.mode !== 'drains') return [];
  const sums = drains.map(() => 0);
  for (const f of s.faces)
    if (f.drain >= 0) sums[f.drain] = (sums[f.drain] ?? 0) + Math.abs(area(f.poly)) / 1e6;
  // Otvory a ostrovy desky do plochy nepatří (orientačně: celá plocha otvoru vpusti platné v jeho těžišti).
  for (const r of holesOf(model, slab)) {
    const i = s.faces.find((f) => insidePolygon(centroid(r), f.poly))?.drain ?? -1;
    if (i >= 0) sums[i] = (sums[i] ?? 0) - Math.abs(area(r)) / 1e6;
  }
  const r = drainageRules(model);
  return drains.flatMap((d, i): DrainageIssue[] => {
    const dn = drainDiameter(model, d);
    const limit = r.areaPerDrain * (dn / 100) ** 2;
    const a = sums[i] ?? 0;
    if (a <= limit + 0.5) return [];
    const message = `K vpusti ${drainLabel(model, d, i)} teče ${Math.round(a)} m² – mez ${Math.round(limit)} m² (DN ${dn})`;
    return [{ kind: 'drainArea', wallIds: [slab.id], at: d.point, message }];
  });
}

function slopeIssues(model: Model, slab: Slab, at: Vec2): DrainageIssue[] {
  const d = slab.drainage;
  const s = slabDrainSurface(model, slab);
  if (!d || !s) return [];
  const r = drainageRules(model);
  const out: DrainageIssue[] = [];
  if (d.slope < r.minSlope - 1e-9)
    out.push({
      kind: 'slope',
      wallIds: [slab.id],
      at,
      message: `Spád ${pct(d.slope)} je pod ${pct(r.minSlope)}`,
    });
  const low = creases(s, slab.outline).filter(
    (c) => c.kind === 'valley' && c.slope < r.minValleySlope - 1e-6,
  );
  for (const c of low) {
    const mid = { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 };
    const message = `Úžlabí má spád ${pct(c.slope)} – nejméně ${pct(r.minValleySlope)}`;
    out.push({ kind: 'valley', wallIds: [slab.id], at: mid, message });
  }
  return out;
}

/** Nejnižší povrch střechy podél atik (mm nad ±0,000). */
function lowestEdge(model: Model, slab: Slab, edges: readonly ParapetEdge[]): number {
  const surface = slabDrainSurface(model, slab);
  const z = edges.flatMap((e) =>
    Array.from({ length: 21 }, (_, i) =>
      slabTopAt(
        model,
        slab,
        {
          x: e.a.x + ((e.b.x - e.a.x) * i) / 20,
          y: e.a.y + ((e.b.y - e.a.y) * i) / 20,
        },
        surface,
      ),
    ),
  );
  return Math.min(...z);
}

function scupperIssues(model: Model, slab: Slab, edges: readonly ParapetEdge[]): DrainageIssue[] {
  const sc = slabScuppers(model, slab);
  if (!sc.length) return [];
  const low = lowestEdge(model, slab, edges);
  const up = slabUpturn(model, slab);
  return sc.flatMap((o): DrainageIssue[] => {
    const wall = edges.find((e) => e.wall.id === o.hostId)?.wall;
    if (!wall) return [];
    const above = wallHeight(model, wall).bottom + o.sill - low;
    if (above <= up + 0.5) return [];
    const message = `Přepad je ${mm(above)} nad nejnižším místem u atik, hydroizolace je vytažená jen ${mm(up)}`;
    const e = edges.find((x) => x.wall.id === o.hostId) as ParapetEdge;
    return [
      {
        kind: 'scupper',
        wallIds: [wall.id],
        at: { x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 },
        message,
      },
    ];
  });
}

/** Vyrovnávací vrstva nestačí na přírůstek spádu (P4, akceptační list 5): povrch v nejvyšším místě vystoupí. */
function levelIssues(model: Model, slab: Slab, at: Vec2): DrainageIssue[] {
  const t = levelThickness(model, slab);
  const s = t === null ? null : slabDrainSurface(model, slab);
  if (!s) return [];
  const top = s.faces.flatMap((f) => f.poly).reduce((b, p) => (s.extraAt(p) > s.extraAt(b) ? p : b), at);
  const short = Math.round((s.extraAt(top) - (t ?? 0)) * 10) / 10;
  if (short <= 0.05) return [];
  const message = `Vyrovnávací vrstva nestačí – v nejvyšším místě chybí ${String(short).replace('.', ',')} mm`;
  return [{ kind: 'levelShort', wallIds: [slab.id], at: top, message }];
}

/** Varování odvodnění jedné střechy (deska s funkcí Střecha a spádem). */
export function slabDrainageIssues(model: Model, slab: Slab): DrainageIssue[] {
  if (slab.slabFunction !== 'roof' || !slab.drainage || slab.drainage.mode === 'none') return [];
  const drains = slabDrains(model, slab.id);
  const edges = parapetEdges(model, slab);
  const at = slab.outline[0] ?? { x: 0, y: 0 };
  return [
    ...countIssues(model, slab, drains, at),
    ...edgeIssues(model, slab, drains, edges),
    ...areaIssues(model, slab, drains),
    ...slopeIssues(model, slab, at),
    ...scupperIssues(model, slab, edges),
    ...levelIssues(model, slab, at),
  ];
}

export function checkDrainage(model: Model, storeyId?: Id): DrainageIssue[] {
  return allSlabs(model)
    .filter((s) => isMain(s) && (!storeyId || s.storeyId === storeyId))
    .flatMap((s) => slabDrainageIssues(model, s));
}
