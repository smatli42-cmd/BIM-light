// Dělení podlahy myší v půdorysu (D3b; Revit Split Face na podlaze v půdorysu): panel podlahy v souřadnicích
// půdorysu (bod půdorysu = bod roviny podlahy), takže díly, dělicí čáry, přichycení a parametry příkazů jsou
// tytéž funkce jako ve výkresu obkladu (jeden mechanismus, základ 20). Okno jen převede myš a spustí příkaz.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { floorPlanPanel } from './panels.ts';
import {
  dividerUnder,
  panelPartsOf,
  partUnder,
  type ElevationDividerHit,
  type ElevationPart,
} from './regions.ts';

/** Díly podlahy místnosti v půdorysu (obrysy políček v souřadnicích půdorysu). */
export function floorPlanParts(model: Model, room: Room): ElevationPart[] {
  const p = floorPlanPanel(model, room);
  return p ? panelPartsOf(room.id, room, p) : [];
}

/** Díl podlahy pod bodem půdorysu `at`, nebo null. */
export const floorPartAt = (model: Model, room: Room, at: Vec2): ElevationPart | null =>
  partUnder(floorPlanParts(model, room), at);

/** Dělicí čára podlahy do `tol` (mm) od bodu půdorysu `at`, nebo null. */
export function floorDividerAt(model: Model, room: Room, at: Vec2, tol: number): ElevationDividerHit | null {
  const p = floorPlanPanel(model, room);
  return p ? dividerUnder(room, [p], at, tol) : null;
}
