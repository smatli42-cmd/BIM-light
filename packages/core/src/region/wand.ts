// Kouzelná hůlka (Archicad Magic Wand, STAV-steny-tvar): nejmenší uzavřená oblast kolem bodu, kterou ohraničují
// 2D čáry podlaží a obrysy stěn. Úseky se rozloží na tětivy, rozdělí v průsečících a z rovinného grafu se
// obejdou stěny (face) – každá hrana má vnitřek po levé ruce. Ostrůvky uvnitř oblasti se neodečtou.
import { shapeSegments } from '../drafting/path.ts';
import { tessellate, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWallGeometry } from '../wall/geometry.ts';

type Seg = readonly [Vec2, Vec2];

/** Kresba, která nic neohraničuje: šrafa, odkazová čára popisky a čáry kóty. */
const NOT_BOUNDARY: ReadonlySet<string> = new Set(['hatch', 'label', 'dim']);

/** Úseky hranic na podlaží: 2D čáry a obrysy stěn. */
export function boundarySegments(model: Model, storeyId: Id): Seg[] {
  const out: Seg[] = [];
  const add = (pts: readonly Vec2[], closed: boolean) => {
    for (let i = 0; i + 1 < pts.length; i++) out.push([pts[i] as Vec2, pts[i + 1] as Vec2]);
    if (closed && pts.length > 2) out.push([pts[pts.length - 1] as Vec2, pts[0] as Vec2]);
  };
  for (const d of Object.values(model.drafts)) {
    if (d.owner.kind !== 'storey' || d.owner.storeyId !== storeyId || NOT_BOUNDARY.has(d.shape.kind))
      continue;
    for (const s of shapeSegments(d.shape)) add(tessellate(s), false);
  }
  for (const g of allWallGeometry(model, storeyId, Number.NEGATIVE_INFINITY).values())
    for (const loop of g.outlines) add(loop, true);
  return out.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-6);
}

/** Parametr průsečíku úseků (na prvním), nebo null. */
function cut(a: Seg, b: Seg): number | null {
  const r = { x: a[1].x - a[0].x, y: a[1].y - a[0].y };
  const s = { x: b[1].x - b[0].x, y: b[1].y - b[0].y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-12) return null;
  const q = { x: b[0].x - a[0].x, y: b[0].y - a[0].y };
  const t = (q.x * s.y - q.y * s.x) / den;
  const u = (q.x * r.y - q.y * r.x) / den;
  return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? t : null;
}

const key = (p: Vec2) => `${Math.round(p.x * 100)},${Math.round(p.y * 100)}`;

/** Rovinný graf: vrcholy a sousedé seřazení podle úhlu. */
function graph(segs: readonly Seg[]) {
  const pts = new Map<string, Vec2>();
  const adj = new Map<string, Set<string>>();
  const link = (a: Vec2, b: Vec2) => {
    const [ka, kb] = [key(a), key(b)];
    if (ka === kb) return;
    pts.set(ka, a).set(kb, b);
    (adj.get(ka) ?? adj.set(ka, new Set()).get(ka))?.add(kb);
    (adj.get(kb) ?? adj.set(kb, new Set()).get(kb))?.add(ka);
  };
  segs.forEach((a, i) => {
    const ts = [0, 1];
    segs.forEach((b, j) => {
      if (i === j) return;
      const t = cut(a, b);
      if (t !== null) ts.push(Math.max(0, Math.min(1, t)));
    });
    const at = (t: number) => ({ x: a[0].x + (a[1].x - a[0].x) * t, y: a[0].y + (a[1].y - a[0].y) * t });
    const sorted = [...new Set(ts)].sort((x, y) => x - y);
    for (let k = 0; k + 1 < sorted.length; k++) link(at(sorted[k] as number), at(sorted[k + 1] as number));
  });
  const ang = (from: string, to: string) => {
    const [a, b] = [pts.get(from) as Vec2, pts.get(to) as Vec2];
    return Math.atan2(b.y - a.y, b.x - a.x);
  };
  const order = new Map<string, string[]>();
  for (const [k, set] of adj)
    order.set(
      k,
      [...set].sort((x, y) => ang(k, x) - ang(k, y)),
    );
  return { pts, order };
}

const area = (poly: readonly Vec2[]) =>
  poly.reduce((s, p, i) => {
    const q = poly[(i + 1) % poly.length] as Vec2;
    return s + p.x * q.y - q.x * p.y;
  }, 0) / 2;

/** Nejmenší uzavřená oblast kolem bodu (proti směru hodin), nebo null. */
export function regionAt(model: Model, storeyId: Id, p: Vec2): Vec2[] | null {
  const { pts, order } = graph(boundarySegments(model, storeyId));
  const seen = new Set<string>();
  let best: Vec2[] | null = null;
  for (const [u, outs] of order)
    for (const v0 of outs) {
      if (seen.has(`${u}>${v0}`)) continue;
      const face: Vec2[] = [];
      let [a, b] = [u, v0];
      for (let guard = 0; guard < 100000 && !seen.has(`${a}>${b}`); guard++) {
        seen.add(`${a}>${b}`);
        face.push(pts.get(a) as Vec2);
        // Další hrana: u vrcholu b první po směru hodin od hrany zpět (b → a) – vnitřek zůstane vlevo.
        const list = order.get(b) ?? [];
        const i = list.indexOf(a);
        const next = list[(i - 1 + list.length) % list.length] as string;
        [a, b] = [b, next];
      }
      const ar = area(face);
      if (ar > 1 && pointInPolygon(p, face) && (!best || ar < area(best))) best = face;
    }
  return best ? simplify(best) : null;
}

/** Vypustí body v přímce (tětivy kolinearních úseků). */
function simplify(poly: readonly Vec2[]): Vec2[] {
  const out = poly.filter((q, i) => {
    const a = poly[(i - 1 + poly.length) % poly.length] as Vec2;
    const b = poly[(i + 1) % poly.length] as Vec2;
    const cr = (q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x);
    return Math.abs(cr) > 1e-6 * Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
  });
  return out.length >= 3 ? out : [...poly];
}
