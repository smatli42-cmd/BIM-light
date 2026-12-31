// Hladký výřez okna s obloukem, kruhem nebo šikmým nadpražím ve 3D (oprava „zubatých“ otvorů 2026-11-30):
// stěna se vyřízne svislými hranoly jen v obdélníku opsaném tvaru (cut.ts, pásy jen kvůli ostění) a kouty
// mezi obdélníkem a tvarem se vrátí jako výplně z materiálu vrstvy stěny – pruhy pod / nad křivkou
// vytažené po hloubce vrstvy. Líc výplně je tak přesná křivka, ne schody po pásech. Půdorys a řez
// zůstávají na pásech (cut.ts). Počítá se z modelu (základ 4), aplikace jen vykreslí.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { aroundOpening, placeOf } from '../reveal/place-of.ts';
import { arcStep } from '../opening/jamb-map.ts';
import { bandCutters, bandLevels, type FillCutter, type Profile } from './cut.ts';
import { planPoint, type FillPlace } from './place.ts';

/** Výplň koutu otvoru ve vrstvě stěny `layer` (index vrstvy jako ve wallGeometry). */
export interface WallFiller {
  readonly layer: number;
  /** Trojúhelníky [x, y, z, …] (mm). */
  readonly mesh: number[];
  /** Hrany křivky na hranách výplně [x, y, z, x, y, z, …]. */
  readonly edges: number[];
  /** Zalomený kousek vrstvy v ostění (omítka / zateplení, reveal/solid.ts); chybí = kout otvoru. */
  readonly reveal?: 'finish' | 'insulation';
  /** Jiný materiál než má vrstva (izolace za kastlíkem stínění). */
  readonly materialId?: Id;
}

/** Skryje hrany stěny v bodech, kde vrátí true ([x, y, z] v mm). */
export type EdgeMask = (q: readonly [number, number, number]) => boolean;

/** Vrstva stěny u otvoru: hloubky od vnějšího líce a světlost, kterou v ní otvor má. */
export interface LayerHole {
  readonly layer: number;
  readonly range: readonly [number, number];
  readonly profile: Profile;
}

export interface FillCuts3d {
  readonly cutters: (layer: number) => readonly FillCutter[];
  readonly fillers: WallFiller[];
  /** Skryje hrany stěny v koutech (obrys opsaného obdélníku). */
  readonly edgeMask?: EdgeMask;
}

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Horní (sign = 1) nebo dolní (−1) obálka konvexního obrysu zleva doprava (Andrew). */
function hull(pts: readonly Vec2[], sign: 1 | -1): Vec2[] {
  const sorted = [...pts].sort((a, b) => a.x - b.x || sign * (a.y - b.y));
  const out: Vec2[] = [];
  for (const q of sorted) {
    while (out.length >= 2 && sign * cross(out[out.length - 2] as Vec2, out[out.length - 1] as Vec2, q) >= 0)
      out.pop();
    out.push(q);
  }
  return out;
}

/**
 * Obálka v hloubce v: levá část posunutá o ostění vlevo, pravá vpravo, horní o ostění nahoře; dolní jen při
 * záporném (stěna přes rám) – rozšíření nahoře spodek otvoru nezvedá.
 */
function shifted(chain: readonly Vec2[], pr: Profile, v: number, sign: 1 | -1): Vec2[] {
  const d0 = pr.delta(v);
  const d = sign > 0 ? d0 : { ...d0, top: Math.min(0, d0.top) };
  const ys = chain.map((q) => q.y);
  const k = ys.indexOf(sign > 0 ? Math.max(...ys) : Math.min(...ys));
  const left = chain.slice(0, k + 1).map((q) => ({ x: q.x - d.left, y: q.y + d.top }));
  const right = chain.slice(k).map((q) => ({ x: q.x + d.right, y: q.y + d.top }));
  return [...left, ...right];
}

type P3 = readonly [number, number, number];

const sub3 = (p: P3, q: P3): P3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross3 = (u: P3, w: P3): P3 => [
  u[1] * w[2] - u[2] * w[1],
  u[2] * w[0] - u[0] * w[2],
  u[0] * w[1] - u[1] * w[0],
];
const dot3 = (u: P3, w: P3): number => u[0] * w[0] + u[1] * w[1] + u[2] * w[2];

/** Šestistěn ze dvou čtyřúhelníků (a = hloubka va, b = vb), stěny natočené ven od těžiště. */
function hexa(a: readonly P3[], b: readonly P3[]): number[] {
  const all = [...a, ...b];
  const n = all.length;
  const c: P3 = [0, 1, 2].map((i) => all.reduce((s, p) => s + p[i as 0 | 1 | 2], 0) / n) as unknown as P3;
  const at = (q: readonly P3[], i: number) => q[i % 4] as P3;
  const faces: P3[][] = [
    [at(a, 0), at(a, 1), at(a, 2), at(a, 3)],
    [at(b, 0), at(b, 3), at(b, 2), at(b, 1)],
    ...[0, 1, 2, 3].map((i) => [at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)]),
  ];
  const mesh: number[] = [];
  for (const f of faces) {
    const [p0, p1, p2, p3] = f as [P3, P3, P3, P3];
    for (const [p, q, r] of [
      [p0, p1, p2],
      [p0, p2, p3],
    ] as [P3, P3, P3][]) {
      const out = dot3(cross3(sub3(q, p), sub3(r, p)), sub3(p, c)) >= 0;
      mesh.push(...p, ...(out ? [...q, ...r] : [...r, ...q]));
    }
  }
  return mesh;
}

/** Pruhy mezi obálkou a vodorovnou hranou `edge`; úsek i se dělí na `counts[i]` dílů. */
function strips(chain: readonly Vec2[], edge: number, counts: readonly number[]): [Vec2, Vec2, Vec2, Vec2][] {
  const out: [Vec2, Vec2, Vec2, Vec2][] = [];
  for (let i = 0; i + 1 < chain.length; i++) {
    const p = chain[i] as Vec2;
    const q = chain[i + 1] as Vec2;
    const n = counts[i] ?? 1;
    for (let k = 0; k < n; k++) {
      const a = { x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n };
      const b = { x: p.x + ((q.x - p.x) * (k + 1)) / n, y: p.y + ((q.y - p.y) * (k + 1)) / n };
      out.push([a, b, { x: b.x, y: edge }, { x: a.x, y: edge }]);
    }
  }
  return out;
}

/** Obálka v hloubce v oříznutá nad spodkem otvoru a její hrana obdélníku (strop / spodek). */
function chainAt(chain: readonly Vec2[], pr: Profile, v: number, sign: 1 | -1) {
  const c = shifted(chain, pr, v, sign).map((q) => ({ x: q.x, y: Math.max(0, q.y) }));
  const ys = c.map((q) => q.y);
  return { c, edge: sign > 0 ? Math.max(...ys) : Math.min(...ys) };
}

/** Pruhy obálky ve dvou hloubkách se stejným dělením (zhuštěné po oblouku stěny). */
function stripPairs(chain: readonly Vec2[], pr: Profile, a: number, b: number, sign: 1 | -1, step: number) {
  const ca = chainAt(chain, pr, a, sign);
  const cb = chainAt(chain, pr, b, sign);
  const counts = ca.c.slice(0, -1).map((q, i) => {
    const wa = (ca.c[i + 1] as Vec2).x - q.x;
    const wb = (cb.c[i + 1] as Vec2).x - (cb.c[i] as Vec2).x;
    return Number.isFinite(step) ? Math.max(1, Math.ceil(Math.max(wa, wb) / step)) : 1;
  });
  return [strips(ca.c, ca.edge, counts), strips(cb.c, cb.edge, counts)] as const;
}

/** Dvojnásobná znaménková plocha. */
const area2 = (s: readonly Vec2[]) =>
  s.reduce((acc, a, i) => acc + cross({ x: 0, y: 0 }, a, s[(i + 1) % s.length] as Vec2), 0);
const area = (s: readonly Vec2[]) => Math.abs(area2(s));

/** Výplně jedné vrstvy (hloubky va–vb) pro jednu obálku. */
function layerFillers(p: FillPlace, pr: Profile, chain: Vec2[], sign: 1 | -1, va: number, vb: number) {
  const mesh: number[] = [];
  const edges: number[] = [];
  const cuts = [va, ...pr.samples.filter((s) => s > va + 0.01 && s < vb - 0.01), vb];
  const step = arcStep(p.wall.path);
  const w = (q: Vec2, v: number): P3 => {
    const pt = planPoint(p, q.x, v);
    return [pt.x, pt.y, p.bottom + q.y];
  };
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i] as number, cuts[i + 1] as number];
    const e = Math.min(1e-3, (b - a) / 4);
    const [sa, sb] = stripPairs(chain, pr, a + e, b - e, sign, step);
    sa.forEach((qa, k) => {
      const qb = sb[k];
      if (!qb || (area(qa) < 1 && area(qb) < 1)) return;
      mesh.push(
        ...hexa(
          qa.map((q) => w(q, a)),
          qb.map((q) => w(q, b)),
        ),
      );
      edges.push(...w(qa[0], a), ...w(qa[1], a), ...w(qb[0], b), ...w(qb[1], b));
    });
  }
  return { mesh, edges };
}

/** Obdélník opsaný obrysu světlosti. */
function boxOf(pr: Profile): Profile {
  const xs = pr.outline.map((q) => q.x);
  const ys = pr.outline.map((q) => q.y);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const outline = [
    { x: x0, y: z0 },
    { x: x1, y: z0 },
    { x: x1, y: z1 },
    { x: x0, y: z1 },
  ];
  return { ...pr, outline };
}

/** Výřez a výplně koutů okna s tvarem nebo ostěním: každá vrstva má svou světlost (reveal/build.ts). */
export function shapedCuts3d(p: FillPlace, layers: readonly LayerHole[]): FillCuts3d {
  const rect = p.type.shape.kind === 'rect';
  const cuts = new Map<number, FillCutter[]>();
  const fillers: WallFiller[] = [];
  const corners: Corner[] = [];
  for (const { layer, range, profile: pr } of layers) {
    const box = rect ? pr : boxOf(pr);
    cuts.set(layer, bandCutters(p, box, bandLevels(p, box, false)));
    if (rect) continue;
    const [upper, lower] = [hull(pr.outline, 1), hull(pr.outline, -1)];
    const [va, vb] = range;
    const parts = [layerFillers(p, pr, upper, 1, va, vb), layerFillers(p, pr, lower, -1, va, vb)];
    const mesh = parts.flatMap((x) => x.mesh);
    if (mesh.length) fillers.push({ layer, mesh, edges: parts.flatMap((x) => x.edges) });
    corners.push({ range, pr, upper, lower });
  }
  return {
    cutters: (i) => cuts.get(i) ?? [],
    fillers,
    ...(rect ? {} : { edgeMask: maskOf(p, corners) }),
  };
}

interface Corner {
  readonly range: readonly [number, number];
  readonly pr: Profile;
  readonly upper: Vec2[];
  readonly lower: Vec2[];
}

/**
 * Bod v koutě některé vrstvy (mimo její světlost o víc než 0,5 mm, ale v opsaném obdélníku) hranu nemá; hrana
 * na křivce kterékoli z vrstev v téže hloubce zůstane.
 */
function maskOf(p: FillPlace, corners: readonly Corner[]): EdgeMask {
  const around = aroundOpening(p);
  return (q) => {
    if (!around(q[0], q[1])) return false;
    const at = placeOf(p, { x: q[0], y: q[1] });
    const z = { x: at.x, y: q[2] - p.bottom };
    const outs = corners.flatMap(({ range, pr, upper, lower }): number[] => {
      if (at.y < range[0] - 2 || at.y > range[1] + 2) return [];
      const v = Math.max(range[0], Math.min(range[1], at.y));
      const poly = [...shifted(upper, pr, v, 1), ...shifted(lower, pr, v, -1).reverse()];
      const [xs, zs] = [poly.map((a) => a.x), poly.map((a) => a.y)];
      const e = 1;
      const inBox =
        z.x >= Math.min(...xs) - e &&
        z.x <= Math.max(...xs) + e &&
        z.y >= Math.min(...zs) - e &&
        z.y <= Math.max(...zs) + e;
      return inBox ? [outsideBy(poly, z)] : [];
    });
    return outs.some((d) => d > 0.5) && !outs.some((d) => Math.abs(d) <= 0.5);
  };
}

/** Jak daleko je bod vně konvexního mnohoúhelníku (≤ 0 = uvnitř nebo na obrysu). */
function outsideBy(poly: readonly Vec2[], q: Vec2): number {
  const sgn = Math.sign(area2(poly)) || 1;
  let worst = -Infinity;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-6) return;
    worst = Math.max(worst, (-sgn * cross(a, b, q)) / l);
  });
  return worst;
}
