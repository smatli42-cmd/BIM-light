// Výška řezu otvoru v půdorysu (STAV-rovina-rezu, Rozhodl Code 1–4): okno, dveře, nika i prázdný otvor
// v řezané stěně se řežou, i když leží celé nad rovinou řezu pohledu – rovina řezu se v místě otvoru
// zvedne do středu otvoru (Revit: okno v řezané stěně je řezané; ČSN 01 3420: rovina řezu prochází okny).
// Otvor s parapetem od 2 000 mm nad podlažím (nadsvětlík, vysoké pásové okno) zůstává nad rovinou
// = čárkovaně (ČSN). Volba u otvoru (Archicad „Zobrazení v půdorysu“) pravidlo přepíše. Jen výpočet.
import type { Model } from '../model/types.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { findWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { openingLevels, openingsOf, type CutRelation } from './geometry.ts';
import type { Opening, PlanDisplay } from './types.ts';

/** Parapet (spodní hrana nad podlažím), od kterého je otvor nad rovinou řezu čárkovaně (mm). */
export const LIFT_SILL_LIMIT = 2000;

export interface OpeningPlanCut {
  /** cut = otvor stěnu v půdorysu přeruší; above / below = čárkovaný obrys. */
  readonly relation: CutRelation;
  /** Rovina řezu zvednutá (nebo snížená) v místě otvoru. */
  readonly lifted: boolean;
  /** Výška, ve které se otvor řeže, nad podlažím (mm); u above / below rovina řezu pohledu. */
  readonly height: number;
  readonly display: PlanDisplay;
}

/** Vztah otvoru k rovině řezu `cutPlane` (mm nad podlažím) a výška, ve které se kreslí. */
export function openingPlanCut(model: Model, o: Opening, cutPlane: number, hostWall?: Wall): OpeningPlanCut {
  const host = hostWall ?? findWall(model, o.hostId);
  const display = o.planDisplay ?? 'auto';
  if (!host) return { relation: 'above', lifted: false, height: cutPlane, display };
  const floor = model.storeys[host.storeyId]?.elevation ?? 0;
  const { bottom, top } = openingLevels(model, o, host);
  const level = floor + cutPlane;
  const natural: CutRelation = level < bottom ? 'above' : level > top ? 'below' : 'cut';
  const keep = { relation: natural, lifted: false, height: cutPlane, display };
  if (display === 'overhead') return { ...keep, relation: natural === 'below' ? 'below' : 'above' };
  if (natural === 'cut') return keep;
  if (display === 'auto' && (natural === 'below' || bottom - floor >= LIFT_SILL_LIMIT)) return keep;
  if (wallCutRelation(model, host, cutPlane) !== 'cut') return keep;
  return { relation: 'cut', lifted: true, height: (bottom + top) / 2 - floor, display };
}

/** Vztah otvoru k rovině řezu v půdorysu (cut = přeruší stěnu, i se zvednutou rovinou). */
export const cutRelation = (model: Model, o: Opening, host: Wall, cutPlane: number): CutRelation =>
  openingPlanCut(model, o, cutPlane, host).relation;

/**
 * Otvory, které v půdorysu stěnu přeruší (i otvory nad rovinou řezu se zvednutou rovinou). Rovina −∞ = stěna
 * bez otvorů (místnosti, řez, povrchy): pod vším neřízne nic, výšky stěny se kvůli tomu nepočítají (01-7).
 */
export const cuttingOpenings = (model: Model, wall: Wall, cutPlane: number): Opening[] =>
  cutPlane === Number.NEGATIVE_INFINITY
    ? []
    : openingsOf(model, wall.id).filter((o) => cutRelation(model, o, wall, cutPlane) === 'cut');
