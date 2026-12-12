// Otvor v desce (D3; základ 19, rozhodnutí prvky stavby 15): stejný druh prvku jako otvor ve stěně –
// IfcOpeningElement, kategorie „opening“ (vrstva, grafika, mazání), hostitel uložený odkazem. Řez je svislý
// (prostup, šachta, schodiště): obrys v půdorysu prořízne všechny desky v `hostIds` (nosnou i podlahu).
// Ukládá se zvlášť od otvorů ve stěně, protože poloha je obrys v půdorysu, ne staničení po stěně.
// Hostitelem může být i střecha (vikýř, komín – roof/holes.ts): svislý řez stejným obrysem.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { GeneratorLink, Status, VariantRef } from '../model/types.ts';
import type { GraphicEffect } from '../style/types.ts';
import type { OpeningFill } from '../window/types.ts';

/**
 * Poloha otvoru kolmo k rovině střechy (střešní okno, základ 19 „kolmo k rovině hostitele“): rovina = hrana
 * obrysu střechy `edge`; `s` = střed otvoru po okapu od začátku hrany, `t` = spodní hrana stavebního otvoru
 * od referenční čáry po spádnici (v rovině spodního líce rámu). `sill` = výška spodní hrany rámu nad podlažím.
 * Ukotvení: `height` drží `sill` (při změně střechy se dopočítá `t`), `plan` drží `t`.
 */
export interface RoofOpeningPlace {
  readonly edge: number;
  readonly s: number;
  readonly t: number;
  readonly sill: number;
  readonly anchor: 'height' | 'plan';
  /** Stavební otvor (mm) – z typu výplně, bez výplně zadaný. */
  readonly width: number;
  readonly height: number;
}

export interface SlabOpening {
  readonly id: Id;
  readonly ifcClass: 'IfcOpeningElement';
  readonly category: 'opening';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  /** Desky, které otvor vyřízne (IfcRelVoidsElement ke každé). */
  readonly hostIds: readonly Id[];
  /** Obrys v půdorysu (mm), proti směru hodin, bez opakování prvního bodu. */
  readonly outline: readonly Vec2[];
  /** Přepis grafiky „ve všech pohledech“ (patro 5). */
  readonly graphicOverride?: GraphicEffect;
  /** Otvor vytvořený generátorem (otvor vikýře v hlavní střeše, základ 16). */
  readonly generator?: GeneratorLink;
  /**
   * Otvor kolmo k rovině střechy (střešní okno); chybí = svislý řez obrysem. Obrys v půdorysu se pak jen
   * odvozuje (průmět stavebního otvoru) a přepočítá se po každém příkazu (roof-window/follow.ts).
   */
  readonly roofPlace?: RoofOpeningPlace;
  /** Výplň (střešní okno) – typ okna se sekcí `roof`. */
  readonly fill?: OpeningFill;
}
