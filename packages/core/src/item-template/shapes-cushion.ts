// Měkký prošívaný povrch na tělesa (STAV-calouneni 4): z voleb dílu spočítá pěnu, podklad, potah, knoflíky a lem.
// Jemnost sítě se řídí počtem dílků, aby kus zůstal pod limitem trojúhelníků; chyby s cestou a mezí.
import type { Vec3 } from '../covering/frame.ts';
import { MAX_TRIANGLES, mapMesh, outwardMesh, type TriMesh } from '../mesh/index.ts';
import { arcParts, baseRing, cushionBody, cushionCover, rimOf, type BodySize } from './cushion-body.ts';
import { cornerSaving, hasCorner } from './cushion-corner.ts';
import { cellCount, reliefOf, type Relief } from './cushion-relief.ts';
import { buttonsMesh, buttonTriangles, PIPING_SIDES, pipingLength, pipingMesh } from './cushion-trim.ts';
import type { CushionInfo, CushionShape } from './cushion-types.ts';
import type { Formula, PartAxis } from './custom-types.ts';
import { num, placeOn, type ShapeCtx } from './shape-context.ts';
import type { PartBox, SolidPiece } from './shapes.ts';

/** Jedno těleso čalounění: role (chybí = role dílu), název a síť nebo hranol. */
export interface CushionSolid {
  readonly role?: string;
  readonly name?: string;
  readonly mesh?: TriMesh;
  readonly piece?: SolidPiece;
  /** Celé schované pod potahem – kreslí se jen v řezu. */
  readonly inside?: true;
}

export interface Cushion {
  readonly solids: readonly CushionSolid[];
  readonly info: CushionInfo;
}

/** Nejjemnější dělení půlky dílku a největší počet trojúhelníků, na který se dělení ještě zjemní. */
const FINEST = 6;
const BUDGET = 18_000;
/** Pod potahem musí zbýt aspoň tolik zaoblení a pod švem tolik pěny (mm). */
const REST = 1;

const mm = (v: number) => String(Math.round(v * 10) / 10);

/** Míry na číslech. */
interface Sizes {
  readonly pitch: readonly [number, number];
  readonly depth: number;
  readonly radius: number;
  readonly corner: number;
  readonly base: number;
  readonly cover: number;
  readonly buttons: number;
  readonly piping: number;
}

function sizesOf(s: CushionShape, c: ShapeCtx): Sizes | null {
  const at = `${c.path}.shape`;
  const before = c.issues.length;
  const get = (f: Formula | undefined, key: string) => {
    const v = f === undefined ? 0 : (num(f, `${at}.${key}`, c) ?? 0);
    if (v < 0) c.issues.push({ path: `${at}.${key}`, message: `hodnota ${mm(v)} – nesmí být záporná` });
    return v;
  };
  const p = s.pitch;
  const pitch: [number, number] = Array.isArray(p)
    ? [get(p[0] as Formula, 'pitch[0]'), get(p[1] as Formula, 'pitch[1]')]
    : [get(p as Formula | undefined, 'pitch'), get(p as Formula | undefined, 'pitch')];
  const out = {
    pitch,
    depth: s.pattern === 'plain' ? 0 : get(s.depth, 'depth'),
    radius: get(s.radius, 'radius'),
    corner: get(s.corner, 'corner'),
    base: get(s.base?.t, 'base.t'),
    cover: get(s.cover?.t, 'cover.t'),
    buttons: get(s.buttons?.d, 'buttons.d'),
    piping: get(s.piping?.d, 'piping.d'),
  };
  return c.issues.length > before ? null : out;
}

const across = (axis: PartAxis, b: PartBox): [number, number, number] =>
  axis === 'z' ? [b.dx, b.dy, b.dz] : axis === 'y' ? [b.dx, b.dz, b.dy] : [b.dy, b.dz, b.dx];

/** Tělo bez lemu: lem přes hranu přečnívá, o přesah je čalounění menší (obálka drží rozměr dílu). */
function bodyOf(s: CushionShape, z: Sizes, b: PartBox): { size: BodySize; over: number } {
  const [w, h, t] = across(s.axis, b);
  // Potah se kolem hrany musí ohnout: poloměr je aspoň o milimetr větší než jeho tloušťka.
  const radius = z.cover ? Math.max(z.radius, z.cover + REST) : z.radius;
  const over = z.piping ? Math.max(0, z.piping / 2 - radius * (1 - Math.SQRT1_2)) : 0;
  return {
    size: { w: w - 2 * over, h: h - 2 * over, thickness: t - over, base: z.base, radius, corner: z.corner },
    over,
  };
}

/** Meze tvaru; hláška říká, která hodnota a kolik smí být nejvýš. */
function limits(
  s: CushionShape,
  z: Sizes,
  k: BodySize,
  cells: readonly [number, number],
  c: ShapeCtx,
): boolean {
  const at = `${c.path}.shape`;
  const soft = k.thickness - k.base;
  const fail = (key: string, message: string) => {
    c.issues.push({ path: `${at}.${key}`, message });
    return false;
  };
  if (soft < z.cover + 2)
    return fail(
      s.base ? 'base.t' : 'cover.t',
      `na pěnu nezbylo místo: tloušťka dílu ${mm(k.thickness)} mm, podklad ${mm(k.base)} a potah ${mm(z.cover)}`,
    );
  const thick = soft - REST;
  if (k.radius > thick)
    return fail('radius', `zaoblení ${mm(k.radius)} mm – nejvýš ${mm(thick)} (tloušťka pěny)`);
  const half = Math.min(k.w, k.h) / 2 - REST;
  if (k.radius > half)
    return fail('radius', `zaoblení ${mm(k.radius)} mm – nejvýš ${mm(half)} (polovina kratší strany)`);
  if (k.corner > half)
    return fail('corner', `zaoblení rohů ${mm(k.corner)} mm – nejvýš ${mm(half)} (polovina kratší strany)`);
  if (s.pattern === 'plain') return true;
  const [alongU, alongV] = [s.pattern !== 'horizontal', s.pattern !== 'vertical'];
  const pitch = Math.min(alongU ? k.w / cells[0] : Infinity, alongV ? k.h / cells[1] : Infinity);
  if (k.radius > pitch / 2 - REST)
    return fail(
      'radius',
      `zaoblení ${mm(k.radius)} mm – nejvýš ${mm(pitch / 2 - REST)} (polovina rozteče prošití)`,
    );
  const deepest = soft - z.cover - REST;
  if (z.depth > deepest)
    return fail('depth', `prošití ${mm(z.depth)} mm – nejvýš ${mm(deepest)} (tloušťka pěny)`);
  return true;
}

/** Počet dílků podél os; směr bez švů má jeden. */
function cellsOf(s: CushionShape, z: Sizes, k: BodySize, c: ShapeCtx): readonly [number, number] | null {
  const uses = [
    s.pattern !== 'plain' && s.pattern !== 'horizontal',
    s.pattern !== 'plain' && s.pattern !== 'vertical',
  ];
  const both = Array.isArray(s.pitch);
  const out: number[] = [];
  for (const i of [0, 1] as const) {
    if (uses[i] && z.pitch[i] < 20) {
      const path = `${c.path}.shape.pitch${both ? `[${i}]` : ''}`;
      c.issues.push({ path, message: `rozteč prošití ${mm(z.pitch[i])} mm – nejméně 20` });
      return null;
    }
    out.push(uses[i] ? cellCount(i ? k.h : k.w, z.pitch[i]) : 1);
  }
  return [out[0] as number, out[1] as number];
}

/** Trojúhelníků celého čalounění při daném dělení. */
function weight(f: Relief, k: BodySize, z: Sizes, sides: number): number {
  const [nu, nv] = [f.us.length - 1, f.vs.length - 1];
  const rim = 2 * (nu + nv) + 4 * arcParts(k.radius);
  const surface = 2 * nu * nv + 2 * rim * (arcParts(k.radius) + 1);
  return (
    surface * (z.cover ? 3 : 1) +
    rim * (z.cover ? 3 : 1) +
    (z.buttons ? f.buttons.length * buttonTriangles(sides) : 0) +
    (z.piping ? rim * PIPING_SIDES * 2 : 0)
  );
}

/** Nejjemnější reliéf, který se vejde do rozpočtu; null = ani nejhrubší se nevejde pod limit kusu. */
function finest(s: CushionShape, z: Sizes, k: BodySize, cells: readonly [number, number], c: ShapeCtx) {
  const spec = { ...k, pattern: s.pattern, cells, depth: z.depth, buttons: z.buttons > 0 };
  for (let i = FINEST; i >= 1; i--) {
    const relief = reliefOf(spec, i);
    const sides = relief.buttons.length > 60 ? 6 : relief.buttons.length > 20 ? 8 : 12;
    const n = weight(relief, k, z, sides);
    if (n <= BUDGET || (i === 1 && n <= MAX_TRIANGLES)) return { relief, sides };
  }
  c.issues.push({
    path: `${c.path}.shape.pitch`,
    message: `prošití ${cells[0]} × ${cells[1]} dílků je na jeden kus moc husté (limit ${MAX_TRIANGLES} trojúhelníků) – zvětši rozteč nebo plochu rozděl na pole`,
  });
  return null;
}

/** Čistá plocha potahu: líc a boky přes celou tloušťku i s podkladem. */
function coverArea([w, h, t]: readonly [number, number, number], corner: number): number {
  const less = cornerSaving(corner);
  return w * h - less.area + (2 * (w + h) - less.length) * t;
}

/** Tělesa čalounění v kvádru dílu; null = chyba (nahlášená s cestou). */
export function cushion(b: PartBox, s: CushionShape, c: ShapeCtx): Cushion | null {
  const z = sizesOf(s, c);
  if (!z) return null;
  const { size: k, over } = bodyOf(s, z, b);
  const cells = cellsOf(s, z, k, c);
  if (!cells || !limits(s, z, k, cells, c)) return null;
  const fine = finest(s, z, k, cells, c);
  if (!fine) return null;
  const { relief, sides } = fine;
  const rim = rimOf(relief, k);
  const place = (p: Vec3) => placeOn(b, s.axis, p.x + over, p.y + over, p.z);
  const put = (m: TriMesh) => outwardMesh(mapMesh(m, place));
  const inside = z.cover ? ({ inside: true } as const) : {};
  const ring = z.base ? baseRing(k, relief, rim, z.cover) : [];
  const lift = (h: number) => ring.map((q) => place({ ...q, z: h }));
  const solids: CushionSolid[] = [
    { mesh: put(cushionBody(k, relief, rim, z.cover)), ...inside },
    ...(z.base
      ? [{ role: s.base?.role, name: 'podklad', piece: { a: lift(0), b: lift(k.base) }, ...inside }]
      : []),
    ...(z.cover
      ? [{ role: s.cover?.role, name: 'potah', mesh: put(cushionCover(k, relief, rim, z.cover)) }]
      : []),
    ...(relief.buttons.length
      ? [{ role: s.buttons?.role, name: 'knoflíky', mesh: put(buttonsMesh(k, relief, z.buttons, sides)) }]
      : []),
    ...(z.piping
      ? [{ role: s.piping?.role, name: 'lem', mesh: put(pipingMesh(k, relief, rim, z.piping)) }]
      : []),
  ].map((x) => x as CushionSolid);
  const size = across(s.axis, b);
  const corner = hasCorner(k) ? k.corner : 0;
  const info: CushionInfo = {
    pattern: s.pattern,
    axis: s.axis,
    size,
    base: z.base,
    foam: size[2] - z.base,
    area: coverArea(size, corner),
    ...(corner && { corner }),
    cells,
    pitch: [k.w / cells[0], k.h / cells[1]],
    buttons: relief.buttons.length,
    piping: z.piping,
    pipingLength: z.piping ? pipingLength(k, relief, rim) : 0,
  };
  return { solids, info };
}
