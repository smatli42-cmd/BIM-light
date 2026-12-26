// Nohy a luby stolu s podnoží z profilu (atyp A4, etapa 4 nohy): čtyři rohové nohy a u rámu obvodové luby
// z pravidla, k nim nohy a luby přidané a upravené zvlášť (table.ts › bars). Lub vede od nohy k noze na tupo; noha pod
// lubem je o jeho výšku kratší. Dráha nohy má dva body: patu a vršek (šikmá noha, table-leg-shape.ts).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { profileSize } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { headAxes, lean, legSize, legTypeOf, taperOf } from './table-leg-shape.ts';
import { barSize, CORNERS, legAxes, placed, underTop, type BarSize } from './table-bar-place.ts';
import type { ShapedTable, TableBar } from './table.ts';

export type BarKind = 'leg' | 'rail';
export const barKind = (key: string): BarKind => (key.startsWith('rail:') ? 'rail' : 'leg');

export interface BarShape {
  readonly key: string;
  readonly kind: BarKind;
  readonly name: string;
  readonly profileId: Id;
  readonly roll: number;
  readonly path: readonly Vec3[];
  /** Měřítko průřezu u podlahy a noha z AI (table-leg-shape.ts). */
  readonly taper?: number;
  readonly typeId?: Id;
  /** Noha: průřez v půdorysu; lub: šířka a výška průřezu. */
  readonly size: BarSize;
}

/** Obvodové luby a nohy, mezi kterými vedou. */
export const FRAME_RAILS: Readonly<Record<string, readonly [string, string]>> = {
  'rail:front': ['leg:fl', 'leg:fr'],
  'rail:back': ['leg:bl', 'leg:br'],
  'rail:left': ['leg:fl', 'leg:bl'],
  'rail:right': ['leg:fr', 'leg:br'],
};
/** Lub vede přes hloubku desky. */
const isAcross = (key: string, b?: TableBar) => key === 'rail:left' || key === 'rail:right' || !!b?.x;

const profileOf = (m: Model, p: ShapedTable, kind: BarKind, own?: TableBar): ProfileDef | undefined =>
  m.profiles[own?.profileId ?? (kind === 'rail' ? (p.railProfileId ?? p.profileId) : p.profileId) ?? ''];

/** Natočení: vlastní, společné, u lubu jinak delší stranou na výšku. */
export function barRoll(p: ShapedTable, kind: BarKind, prof: ProfileDef, own?: TableBar): number {
  if (kind === 'leg') return own?.roll ?? p.legRoll ?? 0;
  const z = profileSize(prof);
  return own?.roll ?? p.railRoll ?? (z.width > z.height ? 90 : 0);
}

interface Leg extends BarShape {
  /** Osa pod deskou (u šikmé nohy jinde než pata). */
  readonly at: Vec2;
  /** Posun osy k středu stolu na 1 mm výšky. */
  readonly lean: Vec2;
}

function legsOf(m: Model, p: ShapedTable, top: number): Leg[] {
  const own = new Map((p.bars ?? []).filter((b) => barKind(b.key) === 'leg').map((b) => [b.key, b]));
  return [...new Set([...Object.keys(CORNERS), ...own.keys()])].flatMap((key) => {
    const b = own.get(key);
    const prof = profileOf(m, p, 'leg', b);
    if (!prof) return [];
    const roll = barRoll(p, 'leg', prof, b);
    const size = legSize(m, p, prof, roll, top, b);
    const { xs, ys } = legAxes(p, size);
    const corner = CORNERS[key];
    const x = b?.x ?? { side: corner?.[0] ?? ('mid' as const) };
    const y = b?.y ?? { side: corner?.[1] ?? ('mid' as const) };
    const raw = { x: placed(x, p.width, xs, size.w), y: placed(y, p.depth, ys, size.h) };
    const foot = b?.x || b?.y ? underTop(p, raw, size) : raw;
    const l = lean(p, foot, top, b);
    const at = { x: foot.x + l.x * top, y: foot.y + l.y * top };
    const path = [
      { ...foot, z: 0 },
      { ...at, z: top },
    ];
    const [taper, typeId] = [taperOf(p, prof, b), legTypeOf(p, b)];
    const shape = { ...(taper && { taper }), ...(typeId && { typeId }) };
    return [
      {
        key,
        kind: 'leg' as const,
        name: 'noha',
        profileId: prof.id,
        roll,
        path,
        size,
        at,
        lean: l,
        ...shape,
      },
    ];
  });
}

/** Lub ve výšce pod deskou mezi dvěma body osy; kratší než 1 mm nevznikne. */
function railShape(m: Model, p: ShapedTable, top: number, key: string, ends: (z: BarSize) => [Vec2, Vec2]) {
  const b = p.bars?.find((x) => x.key === key);
  const prof = profileOf(m, p, 'rail', b);
  if (!prof) return [];
  const roll = barRoll(p, 'rail', prof, b);
  const size = barSize(prof, roll);
  const [a, c] = ends(size);
  if (isAcross(key, b) ? c.y - a.y < 1 : c.x - a.x < 1) return [];
  const z = top - size.h / 2;
  const name = isAcross(key, b) ? 'lub příčný' : 'lub podélný';
  const path = [
    { ...a, z },
    { ...c, z },
  ];
  return [{ key, kind: 'rail' as const, name, profileId: prof.id, roll, path, size } satisfies BarShape];
}

/** Bod na líci nohy na cestě od její osy k `to`; k šikmé noze lub výšky `h` dojde i dolní hranou. */
function legFace(leg: Leg, to: Vec2, h: number): Vec2 {
  const [dx, dy] = [to.x - leg.at.x, to.y - leg.at.y];
  const n = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / n, dy / n];
  const t = Math.min(
    Math.abs(ux) > 1e-9 ? leg.size.w / 2 / Math.abs(ux) : Infinity,
    Math.abs(uy) > 1e-9 ? leg.size.h / 2 / Math.abs(uy) : Infinity,
  );
  const back = Math.max(0, (ux * leg.lean.x + uy * leg.lean.y) * h);
  return { x: leg.at.x + ux * (t - back), y: leg.at.y + uy * (t - back) };
}

function frameRails(m: Model, p: ShapedTable, legs: readonly Leg[], top: number): BarShape[] {
  const own = new Set(p.bars?.map((b) => b.key));
  return Object.entries(FRAME_RAILS).flatMap(([key, [ka, kb]]) => {
    const [a, b] = [ka, kb].map((k) => legs.find((l) => l.key === k));
    if (!a || !b || (p.base !== 'frame' && !own.has(key))) return [];
    return railShape(m, p, top, key, (z) => [legFace(a, b.at, z.h), legFace(b, a.at, z.h)]);
  });
}

/** Kde lub vedený napříč skončí u obvodu: líc nohy v cestě, líc obvodového lubu, jinak osa rohových nohou. */
function railEnd(
  legs: readonly Leg[],
  edge: BarShape | undefined,
  line: number,
  at: number,
  z: BarSize,
  o: End,
) {
  const u = o.across ? 'x' : 'y';
  const v = o.across ? 'y' : 'x';
  const [su, sv] = o.across ? (['w', 'h'] as const) : (['h', 'w'] as const);
  const leg = legs.find(
    (l) => Math.abs(l.at[u] - at) < (l.size[su] + z.w) / 2 && Math.abs(l.at[v] - line) < l.size[sv] / 2 + 5,
  );
  if (leg) return leg.at[v] + o.dir * (leg.size[sv] / 2 - Math.max(0, o.dir * leg.lean[v] * z.h));
  const [a, b] = [edge?.path[0], edge?.path[1]];
  if (!edge || !a || !b) return line;
  const k = (at - a[u]) / (b[u] - a[u] || 1);
  return a[v] + (b[v] - a[v]) * k + (o.dir * edge.size.w) / 2;
}
interface End {
  readonly across: boolean;
  readonly dir: 1 | -1;
}

function addedRails(m: Model, p: ShapedTable, legs: readonly Leg[], frame: readonly BarShape[], top: number) {
  const { xs, ys } = headAxes(p, legs.find((l) => CORNERS[l.key])?.size ?? { w: 40, h: 40 }, top);
  const edge = (k: string) => frame.find((r) => r.key === `rail:${k}`);
  return (p.bars ?? [])
    .filter((b) => barKind(b.key) === 'rail' && !FRAME_RAILS[b.key])
    .flatMap((b) =>
      railShape(m, p, top, b.key, (z) => {
        const end = (k: string, line: number, at: number, across: boolean, dir: 1 | -1) =>
          railEnd(legs, edge(k), line, at, z, { across, dir });
        if (b.x) {
          const x = placed(b.x, p.width, xs, z.w);
          return [
            { x, y: end('front', ys[0], x, true, 1) },
            { x, y: end('back', ys[1], x, true, -1) },
          ];
        }
        const y = placed(b.y ?? { side: 'mid' }, p.depth, ys, z.w);
        return [
          { x: end('left', xs[0], y, false, 1), y },
          { x: end('right', xs[1], y, false, -1), y },
        ];
      }),
    );
}

/** Noha, přes kterou vede lub, končí pod ním; rohová noha a noha na konci lubu jde až pod desku. */
function shortened(leg: Leg, rails: readonly BarShape[], top: number): Leg {
  const over = rails.filter((r) => {
    const [a, b] = [r.path[0] as Vec3, r.path[1] as Vec3];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const n = Math.hypot(dx, dy) || 1;
    const t = ((leg.at.x - a.x) * dx + (leg.at.y - a.y) * dy) / n;
    const off = Math.abs((leg.at.x - a.x) * dy - (leg.at.y - a.y) * dx) / n;
    return t > 0 && t < n && off < (r.size.w + Math.min(leg.size.w, leg.size.h)) / 2 - 0.1;
  });
  if (CORNERS[leg.key] || !over.length) return leg;
  const z = top - Math.max(...over.map((r) => r.size.h));
  const down = top - z;
  const end = { x: leg.at.x - leg.lean.x * down, y: leg.at.y - leg.lean.y * down, z };
  return { ...leg, path: leg.path.map((q, i) => (i ? end : q)) };
}

/** Všechny nohy a luby stolu pod deskou (`top` = její spodní líc) bez smazaných. */
export function tableBars(m: Model, p: ShapedTable, top: number, removed: ReadonlySet<string>): BarShape[] {
  const keep = (b: BarShape) => !removed.has(`table:${b.key}`);
  const all = legsOf(m, p, top);
  const frame = frameRails(m, p, all, top).filter(keep);
  // K noze v rovině desky lub dojde na její líc, noha pod obvodovým lubem už tam nesahá.
  const tall = all.filter(keep).filter((l) => shortened(l, frame, top) === l);
  const rails = [...frame, ...addedRails(m, p, tall, frame, top).filter(keep)];
  const legs = all.filter(keep).map((l) => shortened(l, rails, top));
  return [...legs.map(({ at: _at, lean: _lean, ...leg }): BarShape => leg), ...rails];
}
