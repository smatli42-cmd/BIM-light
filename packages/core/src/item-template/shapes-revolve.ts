// Rotace profilu kolem osy (navrh-3d-tvary 5.5, T2): kulaté a oválné umyvadlo, sifon, nožička. Profil je
// v rovině [poloměr, výška podél osy], bod dílu x, y, z leží na ose ve výšce 0. Plná rotace je kruh prstenců
// (jeden prstenec = profil v jednom úhlu), část kruhu uzavřou dvě rovná čela. Měřítko kolmo na osu dá ovál.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { CREASE_DEG, outwardMesh, ROUND_SEGMENTS, skin, type TriMesh } from '../mesh/index.ts';
import { arcPoints } from './arc-points.ts';
import type { PartAxis, PartShape } from './custom-types.ts';
import { contourOf, contourProblem, num, type ShapeCtx } from './shape-context.ts';

type Revolve = Extract<PartShape, { kind: 'revolve' }>;
const AXIS_EPS = 1e-4;
const RAD = Math.PI / 180;

/** Příčné směry osy: z → x, y; y → x, z; x → y, z (stejně jako rovina vytaženého obrysu). */
const place = (o: Vec3, axis: PartAxis, u: number, v: number, w: number): Vec3 =>
  axis === 'z'
    ? { x: o.x + u, y: o.y + v, z: o.z + w }
    : axis === 'y'
      ? { x: o.x + u, y: o.y + w, z: o.z + v }
      : { x: o.x + w, y: o.y + u, z: o.z + v };

/** Zlomy profilu ostřejší než mez hladkého stínování – kreslí se jako hrany. */
function corners(ring: readonly Vec2[]): number[] {
  const n = ring.length;
  return ring.flatMap((p, i) => {
    const [a, b] = [ring[(i + n - 1) % n] as Vec2, ring[(i + 1) % n] as Vec2];
    const turn = Math.atan2(
      (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x),
      (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y),
    );
    return Math.abs(turn) > CREASE_DEG * RAD ? [i] : [];
  });
}

/** Čísla tvaru: úhel, začátek, měřítko, odsazení od osy; null = chyba (nahlášená). */
function numbers(s: Revolve, c: ShapeCtx) {
  const at = `${c.path}.shape`;
  const before = c.issues.length;
  const value = (f: Revolve['angle'], k: string, or: number) =>
    f === undefined ? or : (num(f, `${at}.${k}`, c) ?? or);
  const out = {
    angle: value(s.angle, 'angle', 360),
    start: value(s.start, 'start', 0),
    offset: value(s.offset, 'offset', 0),
    scale: [value(s.scale?.[0], 'scale[0]', 1), value(s.scale?.[1], 'scale[1]', 1)] as const,
  };
  if (!(out.angle >= 1 && out.angle <= 360))
    c.issues.push({ path: `${at}.angle`, message: `úhel rotace ${out.angle}° – musí být 1…360°` });
  out.scale.forEach((k, i) => {
    if (!(k > 0)) c.issues.push({ path: `${at}.scale[${i}]`, message: `měřítko ${k} – musí být kladné` });
  });
  return c.issues.length > before ? null : out;
}

/** Profil [poloměr, výška] na body: body na ose přesně 0; chyba, když přechází přes osu. */
function profileRing(s: Revolve, offset: number, c: ShapeCtx) {
  const path = `${c.path}.shape.profile`;
  const marks = new Set<number>();
  // Vyznačené body definice (edges) dostanou index po rozložení oblouků.
  const raw = contourOf(s.profile, path, c, (k) => {
    const r = arcPoints(k.points, k.bulges);
    for (const i of s.edges ?? []) marks.add(r.start[i] ?? -1);
    return r.points;
  });
  if (!raw) return null;
  const ring = raw.map((q) => {
    const r = q.x + offset;
    return { x: Math.abs(r) < AXIS_EPS ? 0 : r, y: q.y };
  });
  const low = Math.min(...ring.map((q) => q.x));
  const problem =
    contourProblem(ring) ??
    (low < 0
      ? `profil přechází přes osu rotace o ${Math.round(-low * 10) / 10} mm (poloměr nesmí být záporný)`
      : null);
  if (problem) {
    c.issues.push({ path, message: problem });
    return null;
  }
  for (const i of corners(ring)) marks.add(i);
  return { ring, marks: [...marks].filter((i) => (ring[i]?.x ?? 0) > 0) };
}

/** Obrys čela jako lomené čáry; `flush` = obě čela v jedné rovině (180°), úsek na ose pak není hrana. */
function capOutline(ring: readonly number[], onAxis: readonly boolean[], flush: boolean): number[][] {
  const n = ring.length;
  const seam = (i: number) => flush && onAxis[i] === true && onAxis[(i + 1) % n] === true;
  const cut = ring.findIndex((_, i) => seam(i));
  if (cut < 0) return [[...ring, ring[0] as number]];
  const runs: number[][] = [[]];
  // Obchůzka začíná za úsekem na ose, každý další úsek na ose čáru přeruší.
  for (let k = 1; k <= n; k++) {
    const i = (cut + k) % n;
    runs.at(-1)?.push(ring[i] as number);
    if (seam(i)) runs.push([]);
  }
  return runs.filter((r) => r.length > 1);
}

/** Síť rotace; null = chyba (nahlášená s cestou). */
export function revolve(o: Vec3, s: Revolve, c: ShapeCtx): TriMesh | null {
  const v = numbers(s, c);
  const p = v && profileRing(s, v.offset, c);
  if (!v || !p) return null;
  const full = v.angle > 360 - 1e-6;
  const steps = Math.max(full ? 3 : 1, Math.ceil(((s.segments ?? ROUND_SEGMENTS) * v.angle) / 360 - 1e-6));
  const points: Vec3[] = [];
  const add = (q: Vec3) => points.push(q) - 1;
  const poles = p.ring.map((q) => (q.x === 0 ? add(place(o, s.axis, 0, 0, q.y)) : null));
  const rings = Array.from({ length: full ? steps : steps + 1 }, (_, k) => {
    const t = (v.start + (v.angle * k) / steps) * RAD;
    const [cos, sin] = [Math.cos(t) * v.scale[0], Math.sin(t) * v.scale[1]];
    return p.ring.map((q, i) => poles[i] ?? add(place(o, s.axis, q.x * cos, q.x * sin, q.y)));
  });
  const [first, last] = [rings[0] as number[], rings.at(-1) as number[]];
  const around = full ? [...rings, first] : rings;
  const edges = p.marks.map((i) => around.map((r) => r[i] as number));
  // Rovná čela části kruhu mají vyznačený celý obrys.
  const onAxis = poles.map((q) => q !== null);
  const flush = Math.abs(v.angle - 180) < 1e-6;
  if (!full) edges.push(...[first, last].flatMap((r) => capOutline(r, onAxis, flush)));
  const triangles = skin(points, rings, full ? 'wrap' : { start: p.ring, end: p.ring });
  return outwardMesh({ points, triangles, edges });
}
