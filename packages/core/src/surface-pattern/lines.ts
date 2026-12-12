// Čáry povrchové šrafy na ploše (navrh-povrchove-srafy 4.1, Rozhodl Code 3): modelová šrafa v mm skutečnosti
// v rovině plochy (u, v). Dílec = tentýž výpočet jako spárořez (`tileLayout` s pevným počátkem), rodiny čar
// se oříznou plochou (`clip-line.ts`). Výsledek jsou úsečky v (u, v) – půdorys, pohled, řez i 3D je jen
// přenesou (nic se neukládá, základ 4).
import { clipSegment, type Segment } from '../covering/clip-line.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { bounds, tileLayout } from '../covering/tiling.ts';
import type { TileFormat } from '../covering/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Hatch, HatchModule, LineFamily } from '../hatch/types.ts';

/** Ukotvení vzoru na ploše: počátek (u, v) a natočení (°, proti směru hodin). */
export interface PatternPlace {
  readonly origin: Vec2;
  readonly angle: number;
}

/** Nejvýš tolik úseček na plochu; víc = plocha bez vzoru (příliš hustý vzor na velké ploše). */
export const MAX_PATTERN_SEGMENTS = 20000;

/** Formát dlaždice z dílce šrafy (bez barvy spáry – barvu dává funkce grafiky). */
export const moduleTile = (m: HatchModule, angle: number): TileFormat => ({
  width: m.width,
  height: m.height,
  joint: m.joint,
  jointColor: '#000000',
  align: m.align ?? 'corner',
  bond: m.bond ?? 'stack',
  rotation: angle,
});

/** Nejmenší rozteč vzoru (mm skutečnosti) – pro mez hustoty na papíře a na obrazovce. */
export function patternPitch(h: Hatch): number {
  const m = h.module;
  if (m) return Math.min(m.width, m.height) + m.joint;
  const spacings = h.families.flatMap((f) => (f.kind === 'lines' ? [f.spacing] : []));
  return spacings.length ? Math.min(...spacings) : Infinity;
}

/** Odhad počtu čar na ploše (bez výpočtu) – ochrana před tisíci úseček. */
function estimate(polys: readonly PlanePolygon[], h: Hatch): number {
  const b = bounds(polys);
  const w = b.u1 - b.u0;
  const hh = b.v1 - b.v0;
  const m = h.module;
  if (!m) return h.families.length * ((w + hh) / patternPitch(h));
  const cols = w / (m.width + m.joint) + 1;
  const rows = hh / (m.height + m.joint) + 1;
  return (m.bond ?? 'stack') === 'stack' ? cols + rows : cols * rows + rows;
}

const rot = (p: Vec2, a: number): Vec2 => ({
  x: p.x * Math.cos(a) - p.y * Math.sin(a),
  y: p.x * Math.sin(a) + p.y * Math.cos(a),
});

/** Čárkování úsečky: střídavě čára / mezera od délky `start` na přímce (dash v mm). */
function dashed(s: Segment, dir: Vec2, base: Vec2, dash: readonly number[], start: number): Segment[] {
  const period = dash.reduce((a, b) => a + b, 0);
  if (!dash.length || period <= 0) return [s];
  const t0 = (s.a.x - base.x) * dir.x + (s.a.y - base.y) * dir.y;
  const t1 = (s.b.x - base.x) * dir.x + (s.b.y - base.y) * dir.y;
  const [lo, hi] = t0 < t1 ? [t0, t1] : [t1, t0];
  const at = (t: number): Vec2 => ({ x: base.x + dir.x * t, y: base.y + dir.y * t });
  const out: Segment[] = [];
  let t = lo - ((((lo - start) % period) + period) % period);
  for (; t < hi;) {
    for (let i = 0; i < dash.length && t < hi; i++) {
      const d = dash[i] as number;
      if (i % 2 === 0) {
        const a = Math.max(t, lo);
        const b = Math.min(t + d, hi);
        if (b - a > 0.5) out.push({ a: at(a), b: at(b) });
      }
      t += d;
    }
  }
  return out;
}

/** Rodina rovnoběžných čar v mm skutečnosti, oříznutá plochou. */
function familyLines(polys: readonly PlanePolygon[], f: LineFamily, place: PatternPlace): Segment[] {
  const a = ((f.angle + place.angle) * Math.PI) / 180;
  const dir = rot({ x: 1, y: 0 }, a);
  const nor = rot({ x: 0, y: 1 }, a);
  const b = bounds(polys);
  const corners = [
    { x: b.u0, y: b.v0 },
    { x: b.u1, y: b.v0 },
    { x: b.u0, y: b.v1 },
    { x: b.u1, y: b.v1 },
  ].map((p) => ({ x: p.x - place.origin.x, y: p.y - place.origin.y }));
  const along = corners.map((p) => p.x * dir.x + p.y * dir.y);
  const across = corners.map((p) => p.x * nor.x + p.y * nor.y);
  const shift = f.shift ?? 0;
  const kFrom = Math.floor((Math.min(...across) - shift) / f.spacing);
  const kTo = Math.ceil((Math.max(...across) - shift) / f.spacing);
  const out: Segment[] = [];
  for (let k = kFrom; k <= kTo; k++) {
    const d = k * f.spacing + shift;
    const base = { x: place.origin.x + nor.x * d, y: place.origin.y + nor.y * d };
    const p0 = { x: base.x + dir.x * (Math.min(...along) - 1), y: base.y + dir.y * (Math.min(...along) - 1) };
    const p1 = { x: base.x + dir.x * (Math.max(...along) + 1), y: base.y + dir.y * (Math.max(...along) + 1) };
    for (const s of clipSegment(polys, p0, p1)) out.push(...dashed(s, dir, base, f.dash, k * f.offset));
  }
  return out;
}

/**
 * Úsečky modelové šrafy na ploše (u, v). Kreslicí šrafa (mm na papíře) se tu nepočítá – kreslí ji
 * dnešní primitivum šrafy. Příliš hustý vzor (víc než MAX_PATTERN_SEGMENTS) vrátí prázdno.
 */
export function patternSegments(polys: readonly PlanePolygon[], h: Hatch, place: PatternPlace): Segment[] {
  if (h.units !== 'model' || !polys.length) return [];
  if (estimate(polys, h) > MAX_PATTERN_SEGMENTS) return [];
  if (h.module)
    return [...tileLayout(polys, moduleTile(h.module, place.angle), { x: 0, y: 0 }, place.origin).joints];
  return h.families.flatMap((f) => (f.kind === 'lines' ? familyLines(polys, f, place) : []));
}
