// Kam zařizovací předmět pod kurzorem přijde (docs/navrh-zarizovaci-predmety.md kap. 6): nejbližší stěna, osa v celých
// 10 mm od dorazu a příkaz, který ho vloží. Náhled i příkaz počítá totéž jádro.
import {
  axisAt,
  axisValue,
  draftItem,
  fixtureAt,
  laneAt,
  nearestWall,
  spanOf,
  spotAt,
  type AxisSide,
  type AxisStop,
  type FixtureSpot,
  type Item,
  type Lane,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { fixtureUi, setFixtureUi } from '../../session/fixtures.ts';
import { ownParams } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';

/** Osa pod myší přeskakuje po tolika mm (napsaná míra je přesná). */
const STEP = 10;

export interface Draft {
  readonly model: Model;
  readonly item: Item;
}

export interface Placed {
  readonly item: Item;
  readonly model: Model;
  /** Místo u stěny; null = stojí volně. */
  readonly spot: FixtureSpot | null;
}

/** Návrh kusu podle vybraného druhu a mír; tentýž model drží mezipaměti jádra při pohybu myši. */
export class DraftCache {
  private last: { key: string; of: Model; draft: Draft | null } | null = null;

  take(s: Session): Draft | null {
    const { template, item } = fixtureUi(s);
    if (!template) return null;
    const params = ownParams(item);
    const key = JSON.stringify([s.storeyId, template, params]);
    if (this.last?.key !== key || this.last.of !== s.model)
      this.last = { key, of: s.model, draft: draftItem(s.model, s.storeyId, template, params) };
    return this.last.draft;
  }
}

/** Doraz, od kterého se měří: zvolená strana, jinak bližší. */
export function activeStop(spot: FixtureSpot, side: AxisSide | null): AxisStop {
  const { left, right } = spot.stops;
  if (side) return spot.stops[side];
  return axisValue(left, spot.t) <= axisValue(right, spot.t) ? left : right;
}

/** Osa v celých krocích od bližšího dorazu; dosednutí na souseda nebo zeď zůstane přesné. */
function stepped(lane: Lane, along: number, t: number, turn: FixtureSpot['turn'], side: AxisSide | null) {
  const at = axisAt(lane, along, t);
  if (Math.abs(at - t) > 1e-6) return at;
  const stop = activeStop(spotAt(lane, at, turn), side);
  const value = Math.round(axisValue(stop, at) / STEP) * STEP;
  const next = stop.t + (stop.side === 'left' ? value : -value);
  return Math.abs(axisAt(lane, along, next) - next) < 1e-6 ? next : at;
}

/** Místo u stěny pod kurzorem; null = žádná stěna v dosahu. */
export function spotUnder(s: Session, d: Draft, at: Vec2): FixtureSpot | null {
  const { turn, side } = fixtureUi(s);
  const h = nearestWall(d.model, s.storeyId, at);
  if (!h) return null;
  const lane = laneAt(d.model, d.item, h.line, h.t, turn);
  return spotAt(lane, stepped(lane, spanOf(d.model, d.item, turn).along, h.t, turn, side), turn);
}

/** Totéž místo s napsanou mírou od dorazu. */
export function typedSpot(spot: FixtureSpot, stop: AxisStop, value: number): FixtureSpot {
  const t = stop.t + (stop.side === 'left' ? value : -value);
  return { ...spotAt(spot, t, spot.turn), stops: { ...spotAt(spot, t).stops, [stop.side]: stop } };
}

export function placedAt(s: Session, d: Draft, at: Vec2, spot: FixtureSpot | null): Placed {
  if (!spot) {
    const { facing, turn } = fixtureUi(s);
    return { model: d.model, spot, item: { ...d.item, point: at, rotation: (facing + turn) % 360 } };
  }
  const facing = spot.line.at(spot.t).facing;
  setFixtureUi(s, { facing });
  return { model: d.model, spot, item: fixtureAt(d.model, d.item, spot) };
}

/** Příkaz, který předmět vloží – stejný, jaký pošle AI. */
export function placeParams(s: Session, p: Placed, side: AxisSide | null): Record<string, unknown> {
  const { template, item } = fixtureUi(s);
  const own = ownParams(item);
  const base = {
    ...{ template, status: s.options.newStatus },
    ...(Object.keys(own).length > 0 && { params: own }),
  };
  const { spot } = p;
  if (!spot)
    return {
      ...{ ...base, storeyId: s.storeyId, point: p.item.point, rotation: p.item.rotation },
      mount: { kind: 'free' },
    };
  const stop = activeStop(spot, side);
  const wall = stop.kind === 'corner' || stop.kind === 'end';
  return {
    ...base,
    point: spot.line.at(spot.t).point,
    along: {
      ...{ wall: spot.line.wall.id, face: spot.line.face },
      from: wall ? stop.side : stop.id,
      axis: axisValue(stop, spot.t),
      ...(!wall && { side: stop.side === 'left' ? 'right' : 'left' }),
      ...(spot.turn !== 0 && { turn: spot.turn }),
    },
  };
}
