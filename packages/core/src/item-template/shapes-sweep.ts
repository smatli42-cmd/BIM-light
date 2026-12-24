// Přechod obrysů po dráze (STAV-tvary-3d P): područka, ucho křesla, zahnutá noha. Přechod se spočítá v rovné soustavě
// (u, v, délka dráhy) stejně jako přechod po ose a pak se průřez po průřezu položí na dráhu.
import type { Vec3 } from '../covering/frame.ts';
import type { TriMesh } from '../mesh/index.ts';
import { dist } from '../mesh/vec.ts';
import { centreLine, curveLine, turns, type Stop } from './centre-line.ts';
import type { LoftSection } from './custom-types.ts';
import { loftMesh } from './loft-mesh.ts';
import { filletOf, mm, sectionRows } from './loft-sections.ts';
import { rowAt, type Row } from './loft-wall.ts';
import { placeAlong, stationsOf, tightBend, type Station } from './path-frame.ts';
import { num, pathOf, type ShapeCtx } from './shape-context.ts';
import { outside } from './shapes-loft.ts';
import type { SweepSection, SweepShape } from './sweep-types.ts';

/** Výchozí počet bodů obrysu a největší natočení mezi dvěma průřezy (°). */
export const SWEEP_SEGMENTS = 48;
const TURN_STEP = 8;

const nth = <T>(a: readonly T[], i: number) => a[i] as T;

/** Střednice dráhy; null = chyba (nahlášená). */
function lineOf(o: Vec3, s: SweepShape, c: ShapeCtx): Stop[] | null {
  const at = `${c.path}.shape`;
  const pts = pathOf(s.path, o, c);
  const bend = s.bend === undefined ? 0 : num(s.bend, `${at}.bend`, c);
  if (!pts || bend === null) return null;
  const same = pts.findIndex((p, i) => i > 0 && dist(p, nth(pts, i - 1)) < 0.01);
  if (same > 0 || bend < 0) {
    const where = same > 0 ? `path[${same}]` : 'bend';
    const message =
      same > 0 ? 'bod dráhy leží v předchozím – posuň ho nebo vynech' : 'ohyb nesmí být záporný';
    c.issues.push({ path: `${at}.${where}`, message });
    return null;
  }
  if (s.curve) return curveLine(pts);
  const path = pts.map((p, i) => ({ p, i }));
  const turn = turns(path, bend, 0, c);
  if (!turn) return null;
  return merged(centreLine(path, turn, bend));
}

/** Místa na témž bodě (ohyb přes celý úsek) se spojí v jedno a pořadí bodu dráhy zůstane. */
function merged(line: readonly Stop[]): Stop[] {
  const out: Stop[] = [];
  for (const q of line) {
    const last = out.at(-1);
    if (!last || dist(q.p, last.p) > 1e-4) out.push(q);
    else if (last.knot === undefined && q.knot !== undefined) out[out.length - 1] = { ...last, knot: q.knot };
  }
  return out;
}

/** Obrys s místem v délce dráhy a natočením. */
interface Placed {
  readonly w: number;
  readonly turn: number;
}

/** Místa obrysů na dráze (`at` = pořadí bodu); null = chyba. */
function placesOf(s: SweepShape, all: readonly Station[], c: ShapeCtx): Placed[] | null {
  const path = `${c.path}.shape.sections`;
  const knots = all.filter((q) => q.knot !== undefined);
  const last = knots.length - 1;
  const before = c.issues.length;
  let from = -1;
  const out = s.sections.map((q, i): Placed => {
    const at = q.at === undefined ? 0 : (num(q.at, `${path}[${i}].at`, c) ?? 0);
    const turn = q.turn === undefined ? 0 : (num(q.turn, `${path}[${i}].turn`, c) ?? 0);
    if (at < 0 || at > last)
      c.issues.push({ path: `${path}[${i}].at`, message: `místo ${at} – dráha má body 0 až ${last}` });
    else if (at <= from)
      c.issues.push({
        path: `${path}[${i}].at`,
        message: `místo ${at} – obrysy musí jít po dráze popořadě (předchozí ${from})`,
      });
    from = Math.max(from, at);
    const k = Math.min(last - 1, Math.max(0, Math.floor(at)));
    const [a, b] = [nth(knots, k).s, nth(knots, k + 1).s];
    return { w: a + (b - a) * (at - k), turn };
  });
  return c.issues.length > before ? null : out;
}

/** Natočení průřezu v délce w. */
function turnAt(places: readonly Placed[], w: number): number {
  const k = places.findIndex((p) => p.w >= w);
  if (k < 0) return places.at(-1)?.turn ?? 0;
  const [a, b] = [places[k - 1], nth(places, k)];
  return a ? a.turn + ((b.turn - a.turn) * (w - a.w)) / (b.w - a.w) : b.turn;
}

/** Přechod v rovné soustavě po celé délce dráhy. */
function straightRows(
  s: SweepShape,
  places: readonly Placed[],
  o: { n: number; start: number; end: number; total: number },
  c: ShapeCtx,
): Row[] | null {
  const path = `${c.path}.shape.sections`;
  const section = ({ contour, shift, edge }: SweepSection, w: number): LoftSection => ({
    ...{ at: w, contour },
    ...(shift && { shift }),
    ...(edge !== undefined && { edge }),
  });
  const list = s.sections.map((q, i) => section(q, nth(places, i).w));
  const one = list.length === 1;
  // Jediný obrys platí po celé dráze; chyby se hlásí jen jednou.
  const both = one
    ? [
        { ...nth(list, 0), at: 0 },
        { ...nth(list, 0), at: o.total },
      ]
    : list;
  const own: ShapeCtx = one ? { ...c, issues: [] } : c;
  const [first, last] = [nth(places, 0).w, (places.at(-1) as Placed).w];
  const held = {
    ...{ n: o.n, smooth: !!s.smooth, tidy: true },
    start: one || first < 1e-6 ? o.start : 0,
    end: one || last > o.total - 1e-6 ? o.end : 0,
  };
  const rows = sectionRows(both, path, held, own);
  if (one) c.issues.push(...own.issues.filter((x) => !x.path.startsWith(`${path}[1]`)));
  if (!rows) return null;
  const [a, b] = [nth(rows, 0), rows.at(-1) as Row];
  return [
    ...(a.w > 1e-6 ? [{ w: 0, pts: a.pts }] : []),
    ...rows,
    ...(b.w < o.total - 1e-6 ? [{ w: o.total, pts: b.pts }] : []),
  ];
}

/** Řady doplněné o průřezy v místech dráhy a tam, kde se obrys natáčí. */
function withStations(rows: readonly Row[], all: readonly Station[], places: readonly Placed[]): Row[] {
  const extra = places.flatMap((b, i) => {
    const a = places[i - 1];
    const n = a ? Math.ceil(Math.abs(b.turn - a.turn) / TURN_STEP) : 0;
    return a ? Array.from({ length: Math.max(0, n - 1) }, (_, j) => a.w + ((b.w - a.w) * (j + 1)) / n) : [];
  });
  const marks = [...all.map((q) => ({ w: q.s, sharp: q.sharp })), ...extra.map((w) => ({ w, sharp: false }))];
  const out = [...rows];
  for (const { w, sharp } of marks) {
    const i = out.findIndex((r) => Math.abs(r.w - w) < 1e-6);
    const own = out[i];
    if (own && sharp) out[i] = { ...own, edge: own.edge ?? true };
    if (!own) out.push({ w, pts: rowAt(rows, w).pts, ...(sharp ? { edge: true } : { smooth: true }) });
  }
  return out.sort((a, b) => a.w - b.w);
}

const turned = (p: { x: number; y: number }, deg: number) => {
  const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return deg ? { x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos } : p;
};

/** Ohyb ostřejší než obrys: hláška s místem a největším obrysem. */
function bendIssue(all: readonly Station[], rows: readonly Row[], places: readonly Placed[], c: ShapeCtx) {
  const tight = tightBend(all, (k) => {
    const w = nth(all, k).s;
    const row = rows.find((r) => Math.abs(r.w - w) < 1e-6);
    return row ? row.pts.map((p) => turned(p, turnAt(places, w))) : [];
  });
  if (!tight) return false;
  const s = nth(all, tight.station).s;
  const near = all.reduce((best, q) =>
    q.knot !== undefined && (best.knot === undefined || Math.abs(q.s - s) < Math.abs(best.s - s)) ? q : best,
  );
  c.issues.push({
    path: `${c.path}.shape.path[${near.knot ?? 0}]`,
    message:
      `dráha se tu ohýbá ostřeji, než dovolí obrys – dovnitř ohybu sahá ${mm(tight.reach)} mm, vejde se nejvýš ` +
      `${Math.max(0, Math.floor(tight.most))} mm; zmenši obrys, posuň ho ven (shift), nebo ohyb rozšiř`,
  });
  return true;
}

/** Síť přechodu po dráze; null = chyba (nahlášená s cestou). */
export function sweep(o: Vec3, s: SweepShape, c: ShapeCtx): TriMesh | null {
  const at = `${c.path}.shape`;
  const start = filletOf(s.startFillet, `${at}.startFillet`, c);
  const end = filletOf(s.endFillet, `${at}.endFillet`, c);
  const line = lineOf(o, s, c);
  if (!line || start === null || end === null) return null;
  const all = stationsOf(line, s.up);
  if (typeof all === 'number') {
    const message = `dráha jde rovnoběžně se směrem nahoru (${s.up}) – vynech up, nebo zvol jiný směr`;
    c.issues.push({ path: `${at}.up`, message });
    return null;
  }
  const places = placesOf(s, all, c);
  const n = Math.ceil((s.segments ?? SWEEP_SEGMENTS) / 4) * 4;
  const total = (all.at(-1) as Station).s;
  const plain = places && straightRows(s, places, { n, start, end, total }, c);
  if (!places || !plain) return null;
  const rows = withStations(plain, all, places);
  if (bendIssue(all, rows, places, c)) return null;
  const rings = outside(
    rows,
    {
      base: start,
      rim: end,
      names: ['startFillet', 'endFillet'],
      first: s.sections[0]?.edge,
      last: s.sections.at(-1)?.edge,
    },
    c,
  );
  if (!rings) return null;
  return {
    ...loftMesh(rings, (p) => placeAlong(all, turned(p, turnAt(places, p.z)), p.z)),
    folds: true,
  };
}
