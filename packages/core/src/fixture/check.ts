// Kontrola zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 6): předmět ve stěně, ve dveřích, v jiném
// předmětu, osa blízko boční stěny a málo místa vpředu. Jen čte model a upozorní, nikdy nebrání.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { boxesMeet, boxOfPts, clipConvex, hull } from '../stair/clash-geom.ts';
import { doorZones, type DoorZone } from './doors.ts';
import { hasScreen, isShower, isWallFixture, isWallTap, limitKind } from './kind.ts';
import { isMain } from './main.ts';
import { itemBodies, showerZone, solidsAround, type Solid } from './solids.ts';

export type FixtureCheckKind =
  'fixtureWall' | 'fixtureDoor' | 'fixtureClash' | 'fixtureAxis' | 'fixtureFront';
export const FIXTURE_CHECKS: readonly FixtureCheckKind[] = [
  'fixtureWall',
  'fixtureDoor',
  'fixtureClash',
  'fixtureAxis',
  'fixtureFront',
];

/** Meze (mm): osa WC a umyvadla od boční stěny a volno vpředu podle druhu. */
export interface FixtureLimits {
  readonly axis: number;
  readonly wc: number;
  readonly basin: number;
  readonly bath: number;
}
export const FIXTURE_LIMITS: FixtureLimits = { axis: 450, wc: 500, basin: 650, bath: 650 };

export interface FixtureIssue {
  readonly kind: FixtureCheckKind;
  readonly itemId: Id;
  /** Stěna, dveře nebo kus, kterého se nález týká. */
  readonly otherId: Id | null;
  readonly at: Vec2;
  readonly message: string;
}

/** Dotyk a nepřesnost výpočtu (mm). */
const TOL = 5;
/** Jak daleko se vpředu hledá překážka (mm). */
const LOOK = 6000;
/** Nízká věc na podlaze a to, co visí nad hlavou, místu vpředu nevadí (mm nad podlahou). */
const FEET = 50;
const HEAD = 1900;
/** Šířka místa pro vstup do vany (mm) a krok hledání. */
const ENTRY = 600;
const ENTRY_STEP = 50;

/** Obdélník v soustavě předmětu (x od levého kraje, y od zad) v půdorysu. */
interface Body {
  readonly it: Item;
  readonly name: string;
  readonly width: number;
  readonly depth: number;
  readonly solids: readonly Solid[];
  readonly z: readonly [number, number];
  readonly floor: number;
  readonly toPlan: (x: number, y: number) => Vec2;
  readonly toLocal: (p: Vec2) => Vec2;
}

function bodyOf(m: Model, it: Item): Body | null {
  const s = itemShape(m, it);
  if (!s) return null;
  // Zleva doprava při pohledu na předmět, i zrcadlený.
  const f = itemFrame(m, { ...it, mirrored: false }, s.width);
  const solids = itemBodies(m, it);
  const zs = solids.flatMap((x) => [x.z0, x.z1]);
  const { x: ox, y: oy } = f.origin;
  return {
    ...{ it, solids, width: s.width, depth: s.depth, z: [Math.min(...zs), Math.max(...zs)] },
    name: m.itemTypes?.[it.typeId]?.mark || m.itemTypes?.[it.typeId]?.name || 'Předmět',
    floor: m.storeys[it.storeyId]?.elevation ?? 0,
    toPlan: (x, y) => ({
      x: ox + f.ex.x * (x - s.width / 2) + f.ey.x * y,
      y: oy + f.ex.y * (x - s.width / 2) + f.ey.y * y,
    }),
    toLocal: (p) => ({
      x: (p.x - ox) * f.ex.x + (p.y - oy) * f.ex.y + s.width / 2,
      y: (p.x - ox) * f.ey.x + (p.y - oy) * f.ey.y,
    }),
  };
}

const strip = (b: Body, x0: number, x1: number, y0: number, y1: number) =>
  hull([b.toPlan(x0, y0), b.toPlan(x1, y0), b.toPlan(x1, y1), b.toPlan(x0, y1)]);

interface Hit {
  readonly depth: number;
  readonly at: Vec2;
}

/** Průnik dvou obrysů: menší z jeho rozměrů v osách předmětu a střed. */
function meet(b: Body, own: readonly Vec2[], other: readonly Vec2[]): Hit | null {
  const both = clipConvex(other, own);
  if (both.length < 3) return null;
  const k = boxOfPts(both.map(b.toLocal));
  const depth = Math.min(k.max.x - k.min.x, k.max.y - k.min.y);
  return depth > TOL ? { depth, at: b.toPlan((k.min.x + k.max.x) / 2, (k.min.y + k.max.y) / 2) } : null;
}

const levels = (a: Pick<Solid, 'z0' | 'z1'>, b: Pick<Solid, 'z0' | 'z1'>) =>
  Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);

function clashes(m: Model, b: Body, around: readonly Solid[]): FixtureIssue[] {
  // Mísa pod umyvadlem se ho nedotkne, přesto se tam nevejdou: dva předměty si vadí i nad sebou.
  const other = (id: Id) => m.items?.[id];
  const stands = (id: Id) => !!limitKind(m, b.it) && !!other(id) && !!limitKind(m, other(id) as Item);
  const worst = new Map<Id, Hit & { wall: boolean }>();
  const inShower = (it: Item | undefined) =>
    !!it && !isShower(m, it) && (isWallTap(m, it) || hasScreen(m, it));
  for (const mine of [...b.solids, ...showerZone(m, b.it)])
    for (const o of around) {
      // Baterie a zástěna do koutu patří.
      if ((mine.zone && inShower(other(o.id))) || (o.zone && inShower(b.it))) continue;
      if (!boxesMeet(mine.box, o.box) || (levels(mine, o) <= TOL && !stands(o.id))) continue;
      const h = meet(b, mine.ring, o.ring);
      if (h && h.depth > (worst.get(o.id)?.depth ?? 0)) worst.set(o.id, { ...h, wall: o.wall });
    }
  return [...worst].map(([id, h]) => ({
    ...{ itemId: b.it.id, otherId: id, at: h.at, kind: h.wall ? 'fixtureWall' : 'fixtureClash' },
    message: h.wall
      ? `${b.name} zasahuje ${Math.round(h.depth)} mm do stěny.`
      : `${b.name} se překrývá s kusem ${nameOf(m, id)} o ${Math.round(h.depth)} mm.`,
  }));
}

function nameOf(m: Model, id: Id): string {
  const c = m.cabinets?.[id];
  if (c) return c.mark || c.name;
  const it = m.items?.[id];
  const t = m.itemTypes?.[it?.typeId ?? ''];
  return it?.mark || t?.mark || t?.name || '';
}

function doorIssue(m: Model, b: Body, d: DoorZone): FixtureIssue[] {
  const solids = [...b.solids, ...showerZone(m, b.it)];
  const name = d.label ? `dveří ${d.label}` : 'dveří';
  const touch = (ring: readonly Vec2[]) =>
    solids
      .filter((s) => levels(s, d) > TOL)
      .flatMap((s) => meet(b, s.ring, ring) ?? [])
      .sort((x, y) => y.depth - x.depth)[0];
  const pass = touch(d.pass);
  const swing = pass ? undefined : d.swings.map(touch).find((x) => x);
  const hit = pass ?? swing;
  if (!hit) return [];
  const message = pass ? `${b.name} stojí v průchodu ${name}.` : `${b.name} brání otevření ${name}.`;
  return [{ kind: 'fixtureDoor', itemId: b.it.id, otherId: d.openingId, at: hit.at, message }];
}

/** Nejmenší vzdálenost osy k boční stěně. */
function sideWall(b: Body, around: readonly Solid[], reach: number): Near | null {
  const mid = b.width / 2;
  let best: Near | null = null;
  for (const [x0, x1] of [
    [mid - reach, mid],
    [mid, mid + reach],
  ] as const) {
    const ring = strip(b, x0, x1, TOL, b.depth);
    for (const o of around) {
      if (!o.wall || levels({ z0: b.z[0], z1: b.z[1] }, o) <= TOL || !meet(b, ring, o.ring)) continue;
      for (const p of clipConvex(o.ring, ring)) {
        const value = Math.abs(b.toLocal(p).x - mid);
        if (!best || value < best.value) best = { value, id: o.id, at: p };
      }
    }
  }
  return best;
}

interface Near {
  readonly value: number;
  readonly id: Id;
  readonly at: Vec2;
}

/** Nejbližší překážka před úsekem x0–x1 čela; null = do 6 m nic není. */
function frontAt(b: Body, around: readonly Solid[], x0: number, x1: number): Near | null {
  const ring = strip(b, x0, x1, b.depth, b.depth + LOOK);
  let best: Near | null = null;
  for (const o of around) {
    if (o.zone || levels({ z0: b.floor + FEET, z1: b.floor + HEAD }, o) <= TOL || !meet(b, ring, o.ring))
      continue;
    for (const p of clipConvex(o.ring, ring)) {
      const value = Math.max(0, b.toLocal(p).y - b.depth);
      if (!best || value < best.value) best = { value, id: o.id, at: p };
    }
  }
  return best;
}

/** Volno před předmětem; do dlouhé vany se vstupuje na jednom místě, stačí nejvolnější úsek šířky ENTRY. */
function frontOf(b: Body, around: readonly Solid[], long: boolean): Near | null {
  if (!long || b.width <= ENTRY) return frontAt(b, around, 0, b.width);
  const steps = Math.ceil((b.width - ENTRY) / ENTRY_STEP);
  let best: Near | null = null;
  for (let i = 0; i <= steps; i++) {
    const x = ((b.width - ENTRY) * i) / steps;
    const n = frontAt(b, around, x, x + ENTRY);
    if (!n) return null;
    if (!best || n.value > best.value) best = n;
  }
  return best;
}

export interface FixtureState {
  readonly issues: readonly FixtureIssue[];
  /** Volno vpředu (mm, nejvýš 6 000) a kolik stačí; null = mez pro tento druh není. */
  readonly front: { readonly free: number; readonly need: number } | null;
}

/** Stav jednoho předmětu: nálezy a volno vpředu (panel i vkládání). */
export function fixtureState(m: Model, it: Item, limits: FixtureLimits = FIXTURE_LIMITS): FixtureState {
  const b = bodyOf(m, it);
  if (!b) return { issues: [], front: null };
  const around = solidsAround(m, it.storeyId, new Set([it.id]));
  const kind = limitKind(m, it);
  const issues = [...clashes(m, b, around), ...doorZones(m, it.storeyId).flatMap((d) => doorIssue(m, b, d))];
  if (!kind) return { issues, front: null };
  const side = kind === 'bath' || !(limits.axis > 0) ? null : sideWall(b, around, limits.axis);
  if (side && side.value < limits.axis - 0.5)
    issues.push({
      ...{ kind: 'fixtureAxis', itemId: it.id, otherId: side.id, at: side.at },
      message: `${b.name} má osu ${Math.round(side.value)} mm od boční stěny, stačí ${limits.axis}.`,
    });
  const [need, front] = [limits[kind], frontOf(b, around, kind === 'bath')];
  if (front && front.value < need - 0.5)
    issues.push({
      ...{ kind: 'fixtureFront', itemId: it.id, otherId: front.id, at: front.at },
      message: `${b.name} má vpředu volno ${Math.round(front.value)} mm, stačí ${need}.`,
    });
  return { issues, front: { free: Math.min(LOOK, front?.value ?? LOOK), need } };
}

/** Nálezy všech předmětů u stěny (dotaz model.check); dva překrývající se předměty jsou jeden nález. */
export function fixtureIssues(
  m: Model,
  storeyId?: Id,
  limits: FixtureLimits = FIXTURE_LIMITS,
): FixtureIssue[] {
  const seen = new Set<string>();
  return Object.values(m.items ?? {})
    .filter((it) => (!storeyId || it.storeyId === storeyId) && isMain(it) && isWallFixture(m, it))
    .flatMap((it) => fixtureState(m, it, limits).issues)
    .filter((i) => {
      if (i.kind !== 'fixtureClash') return true;
      const key = [i.itemId, i.otherId].sort().join('|');
      return !seen.has(key) && !!seen.add(key);
    });
}
