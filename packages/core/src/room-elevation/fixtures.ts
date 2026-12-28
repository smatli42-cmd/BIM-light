// Zařizovací předměty ve výkresu obkladu (docs/navrh-zarizovaci-predmety.md, Z3): co na stěně panelu stojí, osy pro řetěz
// pod pohledem a výšky podle druhu vpravo. Kreslí se jen s volbou `RoomElevation.fixtures`; bez ní zůstává výkres,
// jak byl. Obloukové stěny předměty nemají (rozvinutá plocha není průmět).
import type { Id } from '../ids/index.ts';
import { isArcWall } from '../fixture/face-line.ts';
import { wallFixtures, wallMarks, type WallFixture, type WallSpan } from '../fixture/wall-marks.ts';
import { itemFacts } from '../item/draw-view.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { viewShows } from '../view/hidden.ts';
import { findWall } from '../wall/queries.ts';
import type { RoomElevationPanel } from './panels.ts';
import type { RoomElevation } from './types.ts';

/** Odstup řetězů výšek (mm na papíře; pod každým je název druhu). */
export const HEIGHT_ROW_MM = 11;

/** Výšky jednoho druhu předmětu nad podlahou panelu. */
export interface HeightChain {
  readonly label: string;
  readonly itemIds: readonly Id[];
  readonly heights: readonly number[];
}

export interface PanelFixtures {
  readonly span: WallSpan;
  readonly items: readonly WallFixture[];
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

/** Stejné výšky téhož druhu mají jeden řetěz (dvě stejná umyvadla). */
function chainsOf(items: readonly WallFixture[], lift: number, top: number): HeightChain[] {
  const out = new Map<string, HeightChain>();
  for (const { it, outlets } of items) {
    const heights = (outlets?.heights ?? []).map((z) => z + lift).filter((z) => z > 1 && z < top);
    if (!outlets || !heights.length) continue;
    const key = `${outlets.label}|${heights.join()}`;
    const had = out.get(key);
    out.set(key, { label: outlets.label, heights, itemIds: [...(had?.itemIds ?? []), it.id] });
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
  const items = wallFixtures(m, span).filter(
    ({ it }) => viewShows(m, e, it.id) && resolveGraphics(m.display, e, itemFacts(m, it)).effect.visible,
  );
  if (!items.length) return null;
  const lift = -(room.floorOffset ?? 0);
  return {
    ...{ span, items, lift },
    marks: wallMarks(items).map((k) => k.u),
    chains: chainsOf(items, lift, p.box.v1),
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
