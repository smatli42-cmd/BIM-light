// Hranice ploch spádu (hřbety a úžlabí) a šipky spádu – odvozeno z tvaru spádové vrstvy (návrh plocha-strecha
// 4: výkres střechy). Úžlabí = hrana mezi dvěma rovinami jednoho jehlanu (voda po ní teče k vpusti), hřbet =
// hrana mezi jehlany dvou vpustí (rozvodí); obecně podle tvaru povrchu přes hranu (V / Λ, P3 – ruční čáry).
// Hranice obrysu se nekreslí.
import type { Vec2 } from '../geometry/index.ts';
import { area, centroid, evalLin, insidePolygon, type Lin } from './convex.ts';
import type { DrainSurface, SurfaceFace } from './surface.ts';

export interface Crease {
  readonly kind: 'ridge' | 'valley';
  readonly a: Vec2;
  readonly b: Vec2;
  /** Spád podél hrany v % (u úžlabí rozhoduje o odtoku, P3). */
  readonly slope: number;
}

export interface SlopeArrow {
  /** Střed šipky v půdorysu. */
  readonly at: Vec2;
  /** Směr stékání (jednotkový vektor, dolů po spádu). */
  readonly dir: Vec2;
  /** Spád plochy v %. */
  readonly slope: number;
}

const sameLin = (f: Lin, g: Lin) =>
  Math.abs(f.a - g.a) < 1e-9 && Math.abs(f.b - g.b) < 1e-9 && Math.abs(f.c - g.c) < 1e-3;

/** Body hrany pq včetně vrcholů jiných ploch, které na ní leží (sousední plocha se může měnit po délce). */
function splitEdge(p: Vec2, q: Vec2, verts: readonly Vec2[]): Vec2[] {
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  const l2 = dx * dx + dy * dy;
  const ts = verts
    .map((v) => {
      const t = ((v.x - p.x) * dx + (v.y - p.y) * dy) / l2;
      const off = Math.abs((v.x - p.x) * dy - (v.y - p.y) * dx) / Math.sqrt(l2);
      return off < 0.05 && t > 1e-6 && t < 1 - 1e-6 ? t : -1;
    })
    .filter((t) => t > 0)
    .sort((x, y) => x - y);
  return [p, ...ts.map((t) => ({ x: p.x + dx * t, y: p.y + dy * t })), q];
}

/** Spojí navazující úsečky téhož druhu na jedné přímce (čárkovaná čára pak nemá přerušený rytmus). */
function merge(cs: Crease[]): Crease[] {
  const out = [...cs];
  const same = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < 0.05;
  const collinear = (c: Crease, d: Crease) =>
    Math.abs((c.b.x - c.a.x) * (d.b.y - d.a.y) - (c.b.y - c.a.y) * (d.b.x - d.a.x)) <
    1e-6 * Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) * Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y);
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < out.length && !changed; i++)
      for (let j = i + 1; j < out.length && !changed; j++) {
        const [c, d] = [out[i] as Crease, out[j] as Crease];
        if (c.kind !== d.kind || !collinear(c, d) || Math.abs(c.slope - d.slope) > 1e-6) continue;
        const ends: [Vec2, Vec2][] = [
          [c.a, d.a],
          [c.a, d.b],
          [c.b, d.a],
          [c.b, d.b],
        ];
        const k = ends.findIndex(([x, y]) => same(x, y));
        if (k < 0) continue;
        const a = k < 2 ? c.b : c.a;
        const b = k % 2 === 0 ? d.b : d.a;
        out.splice(j, 1);
        out[i] = { kind: c.kind, a, b, slope: c.slope };
        changed = true;
      }
  }
  return out;
}

/**
 * Úžlabí, nebo hřbet: za hranou (bod m) je povrch druhou rovinou g. Leží-li g nad prodloužením f, povrch je
 * tam větší z obou rovin (tvar V = úžlabí), jinak menší (Λ = hřbet). Porovnává se 100 mm za hranou.
 */
function kindAt(f: Lin, g: Lin, m: Vec2, a: Vec2, b: Vec2): Crease['kind'] {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const [dx, dy] = [m.x - mid.x, m.y - mid.y];
  const l = Math.hypot(dx, dy) || 1;
  const far = { x: mid.x + (dx / l) * 100, y: mid.y + (dy / l) * 100 };
  return evalLin(g, far) > evalLin(f, far) ? 'valley' : 'ridge';
}

/** Spád roviny f podél úsečky a → b (%). */
const alongSlope = (f: Lin, a: Vec2, b: Vec2) =>
  (Math.abs(evalLin(f, b) - evalLin(f, a)) / Math.hypot(b.x - a.x, b.y - a.y)) * 100;

/** Hřbety a úžlabí spádové plochy uvnitř obrysu. */
export function creases(surface: DrainSurface, outline: readonly Vec2[]): Crease[] {
  const verts = surface.faces.flatMap((f) => f.poly);
  const out: Crease[] = [];
  for (const f of surface.faces) {
    const ccw = area(f.poly) > 0 ? 1 : -1;
    f.poly.forEach((p, i) => {
      const q = f.poly[(i + 1) % f.poly.length] as Vec2;
      const pts = splitEdge(p, q, verts);
      for (let k = 0; k + 1 < pts.length; k++) {
        const [a, b] = [pts[k] as Vec2, pts[k + 1] as Vec2];
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        if (l < 1) continue;
        // Bod těsně za hranou (vně této plochy): pravá normála u plochy proti směru hodin.
        const m = {
          x: (a.x + b.x) / 2 + (ccw * (b.y - a.y) * 0.5) / l,
          y: (a.y + b.y) / 2 - (ccw * (b.x - a.x) * 0.5) / l,
        };
        if (!insidePolygon(m, outline)) continue;
        const other = surface.planeAt(m);
        // Stejná rovina (i dvě vpusti v řadě mají společnou rovinu za koncem hřbetu) = žádná hrana.
        if (other.tag <= f.tag || sameLin(other.lin, f.lin)) continue;
        out.push({ kind: kindAt(f.lin, other.lin, m, a, b), a, b, slope: alongSlope(f.lin, a, b) });
      }
    });
  }
  return merge(out);
}

/** Šipka spádu v každé rovině spádu (v největším kusu roviny), bez šipky u roviny bez spádu. */
export function slopeArrows(surface: DrainSurface): SlopeArrow[] {
  const byTag = new Map<string, SurfaceFace>();
  for (const f of surface.faces) {
    const prev = byTag.get(f.tag);
    if (!prev || Math.abs(area(f.poly)) > Math.abs(area(prev.poly))) byTag.set(f.tag, f);
  }
  return [...byTag.values()].flatMap((f) => {
    const g = Math.hypot(f.lin.a, f.lin.b);
    if (g < 1e-9) return [];
    return [{ at: centroid(f.poly), dir: { x: -f.lin.a / g, y: -f.lin.b / g }, slope: g * 100 }];
  });
}
