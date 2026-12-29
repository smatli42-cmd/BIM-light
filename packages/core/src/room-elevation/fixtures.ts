// Zařizovací předměty ve výkresu obkladu (docs/navrh-zarizovaci-predmety.md, Z3): co na stěně panelu stojí, osy pro řetěz
// pod pohledem a výšky podle druhu vpravo. Kreslí se jen s volbou `RoomElevation.fixtures`; bez ní zůstává výkres,
// jak byl. Obloukové stěny předměty nemají (rozvinutá plocha není průmět).
import type { Id } from '../ids/index.ts';
import type { DimRef } from '../dimension/types.ts';
import { endPoint } from '../geometry/index.ts';
import { isArcWall } from '../fixture/face-line.ts';
import { onWall, wallFixtures, wallMarks, type WallFixture, type WallSpan } from '../fixture/wall-marks.ts';
import { isShower, isWallTap } from '../fixture/kind.ts';
import { itemFacts } from '../item/draw-view.ts';
import { itemShape } from '../item/frame.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { viewShows } from '../view/hidden.ts';
import { findWall } from '../wall/queries.ts';
import type { PanelFront } from './front-panels.ts';
import type { RoomElevationPanel } from './panels.ts';
import type { RoomElevation } from './types.ts';

/** Odstup řetězů výšek (mm na papíře; pod každým je název druhu). */
export const HEIGHT_ROW_MM = 11;

/** Výšky jednoho druhu předmětu nad podlahou panelu. */
export interface HeightChain {
  readonly label: string;
  readonly itemIds: readonly Id[];
  readonly heights: readonly number[];
  /** Odkud vede odkazová čára ke každé výšce (u); null = od kraje panelu (hrana předstěny). */
  readonly starts: readonly (number | null)[];
}

export interface PanelFixtures {
  readonly span: WallSpan;
  readonly items: readonly PanelFixture[];
  /** Osy a kraje podél stěny (u). */
  readonly marks: readonly number[];
  readonly chains: readonly HeightChain[];
  /** Výška podlahy podlaží nad podlahou panelu (mm); výšky vývodů jsou od podlahy podlaží. */
  readonly lift: number;
}

/** Úsek stěny panelu; null = podlaha, strop nebo obloukový líc. */
export function panelSpan(m: Model, room: Room, p: RoomElevationPanel): WallSpan | null {
  const w = p.wallId && findWall(m, p.wallId);
  if (p.place !== 'wall' || !p.planMark || !w || isArcWall(w)) return null;
  return { storeyId: room.storeyId, ...p.planMark, length: p.box.u1 - p.box.u0 };
}

/** Předmět na stěně panelu nebo na předstěně před ní; u je vždy od kraje panelu. */
export type PanelFixture = WallFixture & { readonly front?: PanelFront };

/** Předměty stěny panelu zleva doprava i s těmi na předstěně: v pohledu je to jedna stěna. */
export function spanFixtures(m: Model, p: RoomElevationPanel, span: WallSpan): PanelFixture[] {
  const own: PanelFixture[] = wallFixtures(m, span);
  const near = (p.fronts ?? []).flatMap((front) => {
    const part = { storeyId: span.storeyId, ...front.planMark, length: front.length };
    return wallFixtures(m, part).map((f): PanelFixture => ({
      ...{ it: f.it, front, marks: f.marks.map((k) => ({ ...k, u: k.u + front.u0 })) },
      outlets: f.outlets && { ...f.outlets, u: f.outlets.u + front.u0 },
    }));
  });
  if (!near.length) return own;
  const ids = new Set(near.map((f) => f.it.id));
  const at = (f: PanelFixture) => f.marks[0]?.u ?? f.outlets?.u ?? 0;
  return [...own.filter((f) => !ids.has(f.it.id)), ...near].sort((a, b) => at(a) - at(b));
}

/** Osa, kraj předmětu nebo kraj předstěny na stěně panelu a hrana, na kterou se kótuje. */
export interface SpanMark {
  readonly u: number;
  readonly ref: DimRef;
}

/** Místa řetězu kót zleva doprava; kraj předstěny jen tam, kde není předmět, od kterého začíná. */
export function spanMarks(
  m: Model,
  p: RoomElevationPanel,
  span: WallSpan,
  items: readonly PanelFixture[],
): SpanMark[] {
  const own = wallMarks(items).map((k): SpanMark => ({
    u: k.u,
    ref: { outline: 'item', ownerId: k.itemId, edge: k.edge },
  }));
  if (!own.length) return own;
  const edges = (p.fronts ?? []).flatMap(({ wallId }) => {
    const w = findWall(m, wallId);
    return (['start', 'end'] as const).flatMap((face): SpanMark[] => {
      const u = w ? onWall(span, endPoint(w.path, face)).u : 0;
      const free = u > 1 && u < span.length - 1 && own.every((k) => Math.abs(k.u - u) > 1);
      return free ? [{ u, ref: { wallId, face } }] : [];
    });
  });
  return [...own, ...edges].sort((a, b) => a.u - b.u);
}

/** Odkazová čára k vývodu začíná tolik od osy a tolik za krajním vývodem (mm, maketa). */
const [FROM_AXIS, FROM_OUTLET] = [160, 110];

/** Odkud vede odkazová čára k výšce z: od kraje předmětu, k vývodu a baterii blíž u osy. */
function startOf(m: Model, { it, outlets }: PanelFixture, z: number): number {
  const own = outlets?.outlets ?? [];
  const near = Math.max(FROM_AXIS, ...own.map((o) => o.shift + FROM_OUTLET));
  const half = (itemShape(m, it)?.width ?? 0) / 2;
  const tap = isShower(m, it) || isWallTap(m, it);
  const byAxis = tap || own.some((o) => Math.abs(o.z - z) < 1);
  return (outlets?.u ?? 0) + (byAxis ? (tap ? near : Math.min(near, half)) : half);
}

/** Dva stejné kusy mají jeden řetěz, čáry vedou od pravého z nich. */
const rightmost = (a: HeightChain['starts'], b: HeightChain['starts'] = []) =>
  a.map((u, i) => (u === null ? null : Math.max(u, b[i] ?? u)));

/** Stejné výšky téhož druhu mají jeden řetěz (dvě stejná umyvadla); na předstěně končí jejím vrškem. */
function chainsOf(m: Model, items: readonly PanelFixture[], lift: number, top: number): HeightChain[] {
  const out = new Map<string, HeightChain>();
  for (const f of items) {
    const { it, outlets, front } = f;
    const own = (outlets?.heights ?? []).map((z) => z + lift).filter((z) => z > 1 && z < top);
    if (!outlets || !own.length) continue;
    const low = front && front.top < top - 1 ? front.top : null;
    const free = low === null ? own : own.filter((z) => z < low - 1);
    const heights = low === null ? free : [...free, low];
    const starts = [...free.map((z) => startOf(m, f, z - lift)), ...(low === null ? [] : [null])];
    const key = `${outlets.label}|${heights.join()}`;
    const had = out.get(key);
    out.set(key, {
      ...{ label: outlets.label, heights, starts: rightmost(starts, had?.starts) },
      itemIds: [...(had?.itemIds ?? []), it.id],
    });
  }
  return [...out.values()];
}

const cache = new WeakMap<Model, WeakMap<RoomElevation, Map<string, PanelFixtures | null>>>();

/** Předměty panelu; null = výkres je bez předmětů nebo na stěně nic není. Pamatuje se: rozmístění čte i pohyb myši. */
export function panelFixtures(
  m: Model,
  room: Room,
  e: RoomElevation,
  p: RoomElevationPanel,
): PanelFixtures | null {
  if (!e.fixtures) return null;
  const views = cache.get(m) ?? new WeakMap<RoomElevation, Map<string, PanelFixtures | null>>();
  cache.set(m, views);
  const byKey = views.get(e) ?? new Map<string, PanelFixtures | null>();
  views.set(e, byKey);
  const hit = byKey.get(p.key);
  if (hit !== undefined) return hit;
  const made = compute(m, room, e, p);
  byKey.set(p.key, made);
  return made;
}

function compute(m: Model, room: Room, e: RoomElevation, p: RoomElevationPanel): PanelFixtures | null {
  const span = panelSpan(m, room, p);
  if (!span) return null;
  const items = spanFixtures(m, p, span).filter(
    ({ it }) => viewShows(m, e, it.id) && resolveGraphics(m.display, e, itemFacts(m, it)).effect.visible,
  );
  if (!items.length) return null;
  const lift = -(room.floorOffset ?? 0);
  return {
    ...{ span, items, lift },
    marks: spanMarks(m, p, span, items).map((k) => k.u),
    chains: chainsOf(m, items, lift, p.box.v1),
  };
}

/** Řetězy výšek se vejdou vpravo od panelu: o kolik mm na papíře se další panel odsune. */
const extraGap = (chains: number) => Math.max(0, chains - 1) * HEIGHT_ROW_MM;

/** Počet řetězů výšek; vadný předmět rozmístění neshodí, chybu ohlásí až kresba svého panelu. */
function chainCount(m: Model, room: Room, e: RoomElevation, p: RoomElevationPanel): number {
  try {
    return panelFixtures(m, room, e, p)?.chains.length ?? 0;
  } catch {
    return 0;
  }
}

/** Panely stěn rozestoupené o řetězy výšek; bez předmětů beze změny. */
export function spreadPanels(
  m: Model,
  room: Room,
  e: RoomElevation,
  panels: readonly RoomElevationPanel[],
): RoomElevationPanel[] {
  if (!e.fixtures) return [...panels];
  let dx = 0;
  return panels.map((p) => {
    if (p.place !== 'wall') return p;
    const moved = dx ? { ...p, dx: p.dx + dx } : p;
    dx += extraGap(chainCount(m, room, e, p)) * e.scale;
    return moved;
  });
}
