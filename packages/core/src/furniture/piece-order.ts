// Pořadí kusů nábytku podle polohy – pro číslování za sebou (zadání uživatele 2026-12-22, STAV-interier
// „Čísla za sebou“ 2): podlaží odspodu, místnosti podle čísla, v místnosti řady. Řada = kusy se stejným směrem
// čel a společnou zadní (nebo přední) rovinou; uvnitř zleva doprava při pohledu na čela, ať mají hloubku
// jakoukoli. Řady u stěn jdou po směru hodin od levého horního rohu místnosti, volně stojící nakonec.
import { dot, leftNormal, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { allFurnitureFacts, type FurnitureFacts } from './facts.ts';
import { pieceOutline } from './piece-outline.ts';

/** Kusy se zády (čely) posunutými nejvýš o tolik stojí v jedné řadě (mm). */
const BACK_TOLERANCE = 150;
const FRONT_TOLERANCE = 50;
/** Řada je u stěny, když má záda nejvýš tak daleko od obrysu místnosti (mm). */
const WALL_GAP = 300;
/** Volně stojící kusy s rozdílem výšky na výkrese do této meze se čtou zleva doprava (mm). */
const BAND = 500;
/** Levé hrany do tohoto rozdílu platí za stejné: spodní kus je pak před horním (mm). */
const EDGE = 10;

/** Kus v řadě: osa `ex` = doprava při pohledu na čelo, `n` = dozadu. */
interface Seat {
  readonly f: FurnitureFacts;
  readonly angle: number;
  readonly ex: Vec2;
  readonly n: Vec2;
  readonly left: number;
  readonly back: Vec2;
  readonly front: Vec2;
  readonly z: number;
}

function seatOf(m: Model, f: FurnitureFacts): Seat {
  const c = m.cabinets[f.id];
  const it = m.items[f.id];
  const angle = c?.angle ?? it?.rotation ?? 0;
  const a = (angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  const n = leftNormal(ex);
  const pts = f.outline.length ? f.outline : [f.center];
  const [xs, ys] = [pts.map((p) => dot(p, ex)), pts.map((p) => dot(p, n))];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const at = (x: number, y: number) => ({ x: ex.x * x + n.x * y, y: ex.y * x + n.y * y });
  const mid = (left + right) / 2;
  const [front, back] = [at(mid, Math.min(...ys)), at(mid, Math.max(...ys))];
  return { f, angle, ex, n, left, back, front, z: c?.elevation ?? it?.elevation ?? 0 };
}

const minus = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });

function inRow(a: Seat, b: Seat): boolean {
  const turn = Math.abs(((((a.angle - b.angle) % 360) + 540) % 360) - 180);
  if (turn > 1) return false;
  return (
    Math.abs(dot(minus(b.back, a.back), a.n)) <= BACK_TOLERANCE ||
    Math.abs(dot(minus(b.front, a.front), a.n)) <= FRONT_TOLERANCE
  );
}

/** Řady kusů, každá zleva doprava (nad sebou: spodní kus dřív). */
function rowsOf(seats: readonly Seat[]): Seat[][] {
  let rows: Seat[][] = [];
  for (const s of seats) {
    const hit = rows.filter((r) => r.some((x) => inRow(x, s)));
    rows = [...rows.filter((r) => !hit.includes(r)), [...hit.flat(), s]];
  }
  return rows.map((r) => {
    // Levá hrana v soustavě jednoho kusu řady – kusy smí být natočené o zlomek stupně jinak.
    const ex = (r[0] as Seat).ex;
    const left = (s: Seat) => Math.round((dot(s.back, ex) - (dot(s.back, s.ex) - s.left)) / EDGE);
    return [...r].sort((a, b) => left(a) - left(b) || a.z - b.z);
  });
}

/** Obrys po směru hodin od levého horního rohu. */
function clockwise(outline: readonly Vec2[]): Vec2[] {
  const area = outline.reduce((s, p, i) => {
    const q = outline[(i + 1) % outline.length] as Vec2;
    return s + p.x * q.y - q.x * p.y;
  }, 0);
  const cw = area > 0 ? [...outline].reverse() : [...outline];
  let k = 0;
  cw.forEach((p, i) => {
    const best = cw[k] as Vec2;
    if (p.y - p.x > best.y - best.x + 1) k = i;
  });
  return [...cw.slice(k), ...cw.slice(0, k)];
}

/** Vzdálenost po obrysu k místu stěny, u které kus zády stojí; null = u stěny nestojí. */
function wallPosition(path: readonly Vec2[], s: Seat): number | null {
  let along = 0;
  let best: { d: number; at: number } | null = null;
  for (let i = 0; i < path.length; i++) {
    const a = path[i] as Vec2;
    const v = minus(path[(i + 1) % path.length] as Vec2, a);
    const len = Math.hypot(v.x, v.y);
    // Stěna rovnoběžná se zády a za nimi (obrys jde po směru hodin, takže doprava při pohledu na čelo).
    if (len > 1 && dot(v, s.ex) / len > 0.99) {
      const r = minus(s.back, a);
      const t = Math.min(len, Math.max(0, dot(r, v) / len));
      const d = Math.hypot(r.x - (v.x / len) * t, r.y - (v.y / len) * t);
      if (d <= WALL_GAP && (!best || d < best.d)) best = { d, at: along + t };
    }
    along += len;
  }
  return best && best.at;
}

/** Volně stojící řady jako text: shora po pásech, v pásu zleva doprava. */
function reading(rows: readonly Seat[][]): Seat[][] {
  const mid = (r: readonly Seat[], k: 'x' | 'y') => r.reduce((s, x) => s + x.f.center[k], 0) / r.length;
  let rest = [...rows].sort((a, b) => mid(b, 'y') - mid(a, 'y'));
  const out: Seat[][] = [];
  while (rest.length) {
    const top = mid(rest[0] as Seat[], 'y');
    const band = rest.filter((r) => top - mid(r, 'y') <= BAND);
    out.push(...band.sort((a, b) => mid(a, 'x') - mid(b, 'x')));
    rest = rest.filter((r) => !band.includes(r));
  }
  return out;
}

/** Obálka kusů – zastoupí obrys místnosti u kusů mimo místnosti. */
function hull(fs: readonly FurnitureFacts[]): Vec2[] {
  const pts = fs.flatMap((f) => (f.outline.length ? f.outline : [f.center]));
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function inPlace(m: Model, fs: readonly FurnitureFacts[], outline: readonly Vec2[] | undefined): Id[] {
  const path = clockwise(outline?.length ? outline : hull(fs));
  const wall: { at: number; row: Seat[] }[] = [];
  const free: Seat[][] = [];
  for (const row of rowsOf(fs.map((f) => seatOf(m, f)))) {
    const at = row.map((s) => wallPosition(path, s)).find((x) => x !== null);
    if (at === undefined || at === null) free.push(row);
    else wall.push({ at, row });
  }
  wall.sort((a, b) => a.at - b.at);
  return [...wall.map((w) => w.row), ...reading(free)].flat().map((s) => s.f.id);
}

/** Kusy `ids` v pořadí polohy v půdorysech (podlaží, místnost, řada, zleva doprava). */
export function orderedInPlan(m: Model, ids: readonly Id[]): Id[] {
  const want = new Set(ids);
  const places = new Map<string, FurnitureFacts[]>();
  // Společný díl (sokl, krycí deska) jde s kusy své sestavy: obálka soklu linky do L by spojila cizí řady.
  const shared: Id[] = [];
  for (const f of allFurnitureFacts(m)) {
    if (!want.has(f.id)) continue;
    if (m.cabinets[f.id]?.shared) {
      shared.push(f.id);
      continue;
    }
    const key = `${f.storeyId}|${f.roomId ?? ''}`;
    places.set(key, [...(places.get(key) ?? []), f]);
  }
  const level = (f: FurnitureFacts) => m.storeys[f.storeyId]?.elevation ?? 0;
  const number = (f: FurnitureFacts) => (f.roomId ? (m.rooms[f.roomId]?.number ?? '') : '');
  const pieces = [...places.values()]
    .sort((p, q) => {
      const [a, b] = [p[0] as FurnitureFacts, q[0] as FurnitureFacts];
      if (a.storeyId !== b.storeyId) return level(a) - level(b) || (a.storeyId < b.storeyId ? -1 : 1);
      // Místnost bez čísla až za očíslovanými, kusy mimo místnosti úplně nakonec.
      const late = (f: FurnitureFacts) => (f.roomId ? (number(f) ? 0 : 1) : 2);
      return late(a) - late(b) || number(a).localeCompare(number(b), 'cs', { numeric: true });
    })
    .flatMap((fs) => {
      const f = fs[0] as FurnitureFacts;
      return inPlace(m, fs, f.roomId ? allRoomGeometry(m, f.storeyId).get(f.roomId)?.outline : undefined);
    });
  return [...pieces, ...shared];
}

/** Kusy `ids` v řezu / pohledu zleva doprava (nad sebou: spodní dřív). */
export function orderedInSection(m: Model, sectionId: Id, ids: readonly Id[]): Id[] {
  const owner = { kind: 'section', sectionId } as const;
  return ids
    .map((id) => {
      const o = pieceOutline(m, id, owner)?.outline ?? [];
      return {
        id,
        left: Math.round(Math.min(...o.map((p) => p.x)) / EDGE),
        z: Math.min(...o.map((p) => p.y)),
      };
    })
    .sort((a, b) => (a.left === b.left ? a.z - b.z : a.left - b.left))
    .map((x) => x.id);
}
