// Plynulé hrany těles v pohledu (fronta R1222-9, katalog-schodiste 27): schodiště je složené z konvexních kusů
// a oblouk z plošek po 3°, ale kreslí se jako jedno těleso. Obrys kusu se v pohledu kreslí jen tam, kde se
// viditelný povrch opravdu láme nebo končí – stejné pravidlo a stejná mez lomu jako ve 3D (stair/solid-edges.ts).
// Postup: hrana se rozdělí v místech, kde ji kříží obrysy ostatních kusů prvku; těsně po obou stranách středu
// každého úseku se zjistí, která ploška je tam nejblíž. Navazují-li na sebe hloubkou i sklonem, hrana se vynechá.
import type { Vec3 } from '../covering/frame.ts';
import { dot3, sub3 } from '../beam/vec3.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { DOWN, SMOOTH_DEG } from '../stair/solid-edges.ts';
import { atFrame, toFrame, type SectionFrame, type SectionPart } from './frame.ts';
import { crossings } from './occlude.ts';
import { ringsOf } from './pieces.ts';
import type { Projected } from './projection.ts';
import type { SectionRange } from './types.ts';
import { facePlanes } from './surface-depth.ts';

export type Seg = [Vec2, Vec2];

/** Ploška tělesa viděná v bodě výkresu: její rovina jako hloubka v bodě a normála. */
export interface SeenFace {
  readonly n: Vec3;
  /** Hloubka roviny plošky v bodě výkresu (i mimo plošku). */
  readonly depth: (p: Vec2) => number;
}
/** Kus složeného tělesa. Hrany mezi kusy jiného materiálu se kreslí vždy. */
export interface PieceFace {
  readonly at: FaceAt;
  /** Hrany uvnitř obrysu kusu (mezi dvěma ploškami přivrácenými k pozorovateli). */
  readonly inner: readonly Seg[];
  readonly material: string;
  /** Kusy se společným podhledem (jedno rameno): plošky podhledu jsou jedna plocha bez ohledu na lom. */
  readonly soffit?: string;
}
/** Přední ploška tělesa v bodě výkresu; null = paprsek těleso mine. */
export type FaceAt = (p: Vec2) => SeenFace | null;

/** Vzdálenost zkušebních bodů od hrany (mm). */
const SIDE = 0.2;
/** Největší skok hloubky, který je ještě návaznost (mm). */
const GAP = 1;
const COS_SMOOTH = Math.cos((SMOOTH_DEG * Math.PI) / 180);

/** Leží bod uvnitř smyčky (sudá-lichá)? */
function within(ring: readonly Vec2[], p: Vec2): boolean {
  let odd = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  });
  return odd;
}

/**
 * Přední ploška kusu v úseku řezu. Hledá se přímo mezi ploškami (ne průnikem poloprostorů): podhled šroubové
 * výseče ze dvou trojúhelníků může být mírně vydutý.
 */
export function frontFace(
  f: SectionFrame,
  part: SectionPart,
  faces: readonly (readonly Vec3[])[],
  range: SectionRange | null,
): FaceAt {
  const dir: Vec3 = { x: f.look.x, y: f.look.y, z: 0 };
  const from = (p: Vec2): Vec3 => ({ ...atFrame(f, p.x, part.d0), z: p.y });
  const seen = facePlanes(faces).flatMap(({ n, a, face }) => {
    const den = dot3(n, dir);
    if (den > -1e-9) return [];
    const ring = face.map((q): Vec2 => ({ x: toFrame(f, q).u, y: q.z }));
    return [{ ring, face: { n, depth: (q: Vec2) => dot3(n, sub3(a, from(q))) / den } }];
  });
  return (p) => {
    if (p.x < part.u0 || p.x > part.u1) return null;
    // Za ořezem výškou se nekreslí nic: hrana ořezu je kraj, ne spára.
    if (range && (p.y < range.bottom || p.y > range.top)) return null;
    let best: SeenFace | null = null;
    let near = f.depth;
    for (const { ring, face } of seen) {
      const d = within(ring, p) ? face.depth(p) : -1;
      if (d >= 0 && d <= near) [near, best] = [d, face];
    }
    return best;
  };
}

/** Část úsečky, kde jsou všechny lineární funkce bodu nezáporné; null = žádná. */
function clipSeg(a: Vec3, b: Vec3, limits: readonly ((p: Vec3) => number)[]): [Vec3, Vec3] | null {
  let [t0, t1] = [0, 1];
  for (const fn of limits) {
    const [va, vb] = [fn(a), fn(b)];
    if (va < 0 && vb < 0) return null;
    const t = va / (va - vb);
    if (va < 0) t0 = Math.max(t0, t);
    else if (vb < 0) t1 = Math.min(t1, t);
  }
  if (t1 - t0 < 1e-9) return null;
  const at = (t: number): Vec3 => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  });
  return [at(t0), at(t1)];
}

const pointKey = (p: Vec3) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)},${Math.round(p.z * 10)}`;

/** Hrany kusu mezi dvěma přivrácenými ploškami v mezích `limits` na výkrese (obrys kusu je kreslí zvlášť). */
export function innerEdges(
  f: SectionFrame,
  faces: readonly (readonly Vec3[])[],
  limits: readonly ((p: Vec3) => number)[],
): Seg[] {
  const dir: Vec3 = { x: f.look.x, y: f.look.y, z: 0 };
  const once = new Set<string>();
  const out: Seg[] = [];
  for (const { n, face } of facePlanes(faces)) {
    if (dot3(n, dir) > -1e-9) continue;
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length] as Vec3;
      const key = [pointKey(a), pointKey(b)].sort().join('|');
      const cut = once.has(key) ? clipSeg(a, b, limits) : null;
      once.add(key);
      if (cut) out.push(cut.map((q): Vec2 => ({ x: toFrame(f, q).u, y: q.z })) as Seg);
    });
  }
  return out;
}

/** Kreslené hrany pohledové plochy: obrys a u kusu složeného tělesa i hrany uvnitř něj. */
export const edgesOf = (p: Projected): Seg[] => [
  ...ringsOf(p.shapes).flatMap((ring) => ring.map((a, i): Seg => [a, ring[(i + 1) % ring.length] as Vec2])),
  ...(p.face?.inner ?? []),
];

/** Kusy jednoho prvku podle id – hrany se posuzují jen vůči vlastním kusům. */
export function facesByElement(items: readonly Projected[]): ReadonlyMap<Id, readonly Projected[]> {
  const out = new Map<Id, Projected[]>();
  for (const p of items) {
    if (!p.face) continue;
    const own = out.get(p.elementId);
    if (own) own.push(p);
    else out.set(p.elementId, [p]);
  }
  return out;
}

/** Nejbližší ploška kusů v bodě a materiál kusu, kterému patří. */
function front(own: readonly Projected[], p: Vec2) {
  let best: { face: SeenFace; piece: PieceFace; d: number } | null = null;
  for (const x of own) {
    const hit = x.face?.at(p);
    if (!x.face || !hit) continue;
    const d = hit.depth(p);
    if (d < (best?.d ?? Number.POSITIVE_INFINITY)) best = { face: hit, piece: x.face, d };
  }
  return best;
}

/** Navazuje povrch prvku přes bod `m` hrany plynule? `n` = jednotkový směr kolmo na hranu. */
function smoothAt(own: readonly Projected[], m: Vec2, n: Vec2): boolean {
  const [pa, pb] = [
    { x: m.x + n.x * SIDE, y: m.y + n.y * SIDE },
    { x: m.x - n.x * SIDE, y: m.y - n.y * SIDE },
  ];
  const [a, b] = [front(own, pa), front(own, pb)];
  if (!a || !b || a.piece.material !== b.piece.material) return false;
  const [da, db] = [a.face.depth(m), b.face.depth(m)];
  // Strmá ploška (kraj oblouku) mění hloubku rychle; o to volnější je mez, když úzkou plošku body přeskočí.
  const slack = GAP + 2 * Math.max(Math.abs(da - a.d), Math.abs(db - b.d));
  if (Math.abs(da - db) > slack) return false;
  // Šroubový podhled a podhled kosých stupňů: dvojice trojúhelníků se láme i o 30°, plocha je ale jedna.
  const down = a.face.n.z < DOWN && b.face.n.z < DOWN;
  if (down && a.piece.soffit && a.piece.soffit === b.piece.soffit) return true;
  return dot3(a.face.n, b.face.n) >= COS_SMOOTH;
}

interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}
const boxes = new WeakMap<Projected, Box>();
function boxOf(p: Projected): Box {
  let b = boxes.get(p);
  if (!b) {
    const pts = ringsOf(p.shapes).flat();
    const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
    b = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    boxes.set(p, b);
  }
  return b;
}

/** Kusy, které mohou mít něco společného s hranou (zábradlí jich má stovky, u hrany leží pár). */
function around([a, b]: Seg, own: readonly Projected[]): Projected[] {
  const [x0, x1] = [Math.min(a.x, b.x) - GAP, Math.max(a.x, b.x) + GAP];
  const [y0, y1] = [Math.min(a.y, b.y) - GAP, Math.max(a.y, b.y) + GAP];
  return own.filter((p) => {
    const o = boxOf(p);
    return o.x0 <= x1 && o.x1 >= x0 && o.y0 <= y1 && o.y1 >= y0;
  });
}

/** Části viditelných úseček, na kterých se povrch prvku láme nebo končí. */
export function withoutSmoothSeams(segs: readonly Seg[], own: readonly Projected[] | undefined): Seg[] {
  if (!own) return [...segs];
  return segs.flatMap(([a, b]) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-6) return [];
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const near = around([a, b], own);
    const ts = [0, 1, ...near.flatMap((o) => crossings(a, b, ringsOf(o.shapes)))].sort((x, y) => x - y);
    const kept: [number, number][] = [];
    ts.slice(1).forEach((t1, i) => {
      const t0 = ts[i] as number;
      if ((t1 - t0) * len < 1e-3 || smoothAt(near, at((t0 + t1) / 2), n)) return;
      const last = kept.at(-1);
      if (last && (t0 - last[1]) * len < 1e-3) last[1] = t1;
      else kept.push([t0, t1]);
    });
    return kept.length === 1 && kept[0]?.[0] === 0 && kept[0][1] === 1
      ? [[a, b] as Seg]
      : kept.map(([t0, t1]): Seg => [at(t0), at(t1)]);
  });
}
