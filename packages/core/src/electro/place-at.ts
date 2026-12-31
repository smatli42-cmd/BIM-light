// Kam klik vloží elektro prvek (návrh elektro K2, 3.3; E2a): typ na stěnu = nejbližší líc stěny do 300 mm
// (strana podle bližšího líce, `flip` ji přehodí – mezerník), jinak se nevloží („Klikni na stěnu“); typ na
// strop = bod v místnosti, do 300 mm od středu místnosti se přichytí ke středu, `free` (Shift) = volný bod.
// Stejný výsledek pro myš i AI (základ 6, 15): nástroj z něj dělá náhled i electro.create.
import { add, dot, mul, nearestOnPath, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import { withElectroType } from './later-types.ts';
import { electroAboveFront } from '../wall-front/electro.ts';
import { electroFrame } from './place.ts';
import type { ElectroElement } from './types.ts';

/** Jak daleko od líce stěny se klik ještě nabídne na stěnu (mm, pravidlo jako u otvoru). */
export const ELECTRO_WALL_REACH = 300;
/** Do jaké vzdálenosti od středu místnosti se stropní prvek přichytí ke středu (mm). */
export const ELECTRO_ROOM_REACH = 300;

export type ElectroPlacement =
  | {
      readonly ok: true;
      readonly snap: 'face' | 'roomCenter' | 'free';
      /** Místo osazení (líc stěny / bod na stropě) v mm. */
      readonly point: Vec2;
      /** Parametry pro electro.create (bez typeId). */
      readonly params: { wallId: Id; offset: number; side: 'ref' | 'opp' } | { storeyId: Id; point: Vec2 };
    }
  | { readonly ok: false; readonly hint: string };

export interface PlaceOptions {
  /** Přehodit stranu stěny (mezerník, dvojitá šipka). */
  readonly flip?: boolean | undefined;
  /** Stropní prvek bez přichycení ke středu místnosti (Shift). */
  readonly free?: boolean | undefined;
  /** Výška osy nad podlahou (mm); chybí = podle typu. Nad nízkou předstěnou se bere stěna za ní. */
  readonly height?: number | undefined;
}

const r10 = (v: number) => Math.round(v / 10) * 10;

/** Líc stěny nejbližší bodu: vzdálenost od těla stěny (0 uvnitř) a strana. */
function faceNear(m: Model, w: Wall, p: Vec2) {
  const offset = Math.max(0, Math.min(lengthAt(w.path, p), lengthAt(w.path, w.path.end)));
  const st = stationAt(w.path, offset);
  const o = dot(sub(p, st.point), st.normal);
  const f = wallSection(m, w, undefined, fracAt(w, offset)).faces;
  const [lo, hi] = [Math.min(f.ref, f.opp), Math.max(f.ref, f.opp)];
  // Za koncem stěny se přičte i přesah podél osy (klik v prodloužení stěny není „u líce“).
  const along = Math.abs(dot(sub(p, st.point), { x: -st.normal.y, y: st.normal.x }));
  const gap = Math.hypot(o < lo ? lo - o : o > hi ? o - hi : 0, along);
  const side: 'ref' | 'opp' = Math.abs(o - f.ref) <= Math.abs(o - f.opp) ? 'ref' : 'opp';
  return { offset, gap, side, faces: f, st };
}

function onWall(m: Model, storeyId: Id, p: Vec2, flip: boolean): ElectroPlacement {
  let best: { w: Wall; d: number } | undefined;
  for (const w of allWalls(m)) {
    if (w.storeyId !== storeyId || w.outline || w.status === 'demolished') continue;
    const d = faceNear(m, w, p).gap + nearestOnPath(w.path, p).distance * 1e-6;
    if (d <= ELECTRO_WALL_REACH && (!best || d < best.d)) best = { w, d };
  }
  if (!best) return { ok: false, hint: 'Klikni na stěnu' };
  const near = faceNear(m, best.w, p);
  const side = flip ? (near.side === 'ref' ? 'opp' : 'ref') : near.side;
  const offset = Math.max(0, Math.min(r10(near.offset), lengthAt(best.w.path, best.w.path.end)));
  const st = stationAt(best.w.path, offset);
  const point = add(st.point, mul(st.normal, near.faces[side]));
  return { ok: true, snap: 'face', point, params: { wallId: best.w.id, offset, side } };
}

/** Prvek nad horní hranou předstěny: místo na stěně za ní (stejně jako ho uloží electro.create). */
function behindFront(m: Model, at: ElectroPlacement, typeId: Id, height?: number): ElectroPlacement {
  if (!at.ok || !('wallId' in at.params)) return at;
  const { wallId, offset, side } = at.params;
  const host = { kind: 'wall' as const, wallId, offset, side };
  const probe = { typeId, storeyId: '', host, ...(height !== undefined && { height }) } as ElectroElement;
  const el = electroAboveFront(m, probe);
  const point = el === probe || el.host.kind !== 'wall' ? null : electroFrame(m, el)?.origin;
  if (!point || el.host.kind !== 'wall') return at;
  const { kind: _kind, ...params } = el.host;
  return { ...at, point, params };
}

/** Těžiště obrysu (mm). */
function centroid(pts: readonly Vec2[]): Vec2 {
  let a = 0;
  let x = 0;
  let y = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    const c = p.x * q.y - q.x * p.y;
    a += c;
    x += (p.x + q.x) * c;
    y += (p.y + q.y) * c;
  });
  return a ? { x: x / (3 * a), y: y / (3 * a) } : (pts[0] ?? { x: 0, y: 0 });
}

/** Středy a obrysy místností podlaží; spočítané jednou na model (pohyb myši nesmí počítat geometrii). */
const CENTERS = new WeakMap<Model, Map<Id, { outline: readonly Vec2[]; center: Vec2 }[]>>();
function roomCenters(m: Model, storeyId: Id) {
  let byStorey = CENTERS.get(m);
  if (!byStorey) CENTERS.set(m, (byStorey = new Map()));
  let out = byStorey.get(storeyId);
  if (!out) {
    // Bouraná místnost ve skutečnosti zmizí: její střed prvek nechytá, stejně jako bouraná stěna.
    out = [...allRoomGeometry(m, storeyId)]
      .filter(([id, g]) => g.outline.length > 2 && m.rooms[id]?.status !== 'demolished')
      .map(([, g]) => ({ outline: g.outline, center: centroid(g.outline) }));
    byStorey.set(storeyId, out);
  }
  return out;
}

function onCeiling(m: Model, storeyId: Id, p: Vec2, free: boolean): ElectroPlacement {
  const at = (point: Vec2, snap: 'roomCenter' | 'free'): ElectroPlacement => ({
    ok: true,
    snap,
    point,
    params: { storeyId, point },
  });
  const raw = { x: r10(p.x), y: r10(p.y) };
  if (free) return at(raw, 'free');
  for (const { outline, center: c } of roomCenters(m, storeyId)) {
    if (!pointInPolygon(p, outline)) continue;
    if (Math.hypot(c.x - p.x, c.y - p.y) <= ELECTRO_ROOM_REACH) return at(c, 'roomCenter');
  }
  return at(raw, 'free');
}

/** Místo vložení prvku typu `typeId` klikem do bodu `p` podlaží `storeyId`. */
export function electroPlaceAt(
  model: Model,
  storeyId: Id,
  typeId: Id,
  p: Vec2,
  o: PlaceOptions = {},
): ElectroPlacement {
  const m = withElectroType(model, typeId);
  const t = m.electroTypes[typeId];
  if (!t) return { ok: false, hint: `Typ elektro ${typeId} neexistuje` };
  if (t.mount !== 'wall') return onCeiling(m, storeyId, p, !!o.free);
  return behindFront(m, onWall(m, storeyId, p, !!o.flip), typeId, o.height);
}
