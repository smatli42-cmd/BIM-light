// Typ stěny a skladba (základy 10, 21; plán stěn Z1). IFC: IfcMaterialLayerSet.
// Vrstvy jsou seřazené od referenční strany ke straně tloušťky; tloušťka typu = součet vrstev.
import type { Id } from '../ids/index.ts';
import type { LibraryRef } from '../model/types.ts';
import type { WallProperties } from '../wall-props/types.ts';

/** Funkce vrstvy: jádro / izolace / povrch. */
export type LayerFunction = 'core' | 'insulation' | 'finish';
export const LAYER_FUNCTIONS: readonly LayerFunction[] = ['core', 'insulation', 'finish'];

/** Vrstva = materiál + tloušťka (mm) + funkce + prodloužení nahoře a dole (mm, využije krok Z3). */
export interface WallLayer {
  readonly materialId: Id;
  readonly thickness: number;
  readonly function: LayerFunction;
  readonly extendTop: number;
  readonly extendBottom: number;
  /**
   * Jen skladba střechy (přesah, pokyn uživatele 2026-12-01, P4 2026-12-09): vrstva v přesahu za lícem zdi
   * pokračuje, pokračuje jen krokvemi (okap pás dřeva, štít krajní krokev), nebo končí u stěny. Bez hodnoty
   * podle polohy: nad nosnou vrstvou pokračuje, nosná jen krokve, pod nosnou končí.
   */
  readonly overhang?: LayerOverhang;
  /** Jen skladba střechy: materiál krokví v přesahu (volba „jen krokve“); bez hodnoty Dřevo (P4). */
  readonly overhangMaterialId?: Id;
  /**
   * Proměnná vrstva (jako vrstva „Variable“ v Revitu): `slope` = proměnná vrstva lichoběžníkové stěny,
   * u desky spádová vrstva ploché střechy; `level` = vyrovnávací vrstva desky (terče, štěrkové lože –
   * mění tloušťku opačně než spádová, plocha-strecha P4). Bez příznaku v pásu stěny se mění nejtlustší
   * jádro (`variableLayerIndex`). Každý druh je ve skladbě nejvýš jednou.
   */
  readonly variable?: LayerVariable;
  /**
   * Zalamuje se vrstva do ostění otvoru (O1)? Chybí = podle funkce: povrch u líce a vnější izolace ano, jádro
   * a vnitřní izolace ne (reveal/stack.ts).
   */
  readonly reveal?: LayerReveal;
  /**
   * Čára na jedné hraně vrstvy v řezu (Archicad: čára oddělující vrstvy kompozitu), i když jsou hranice vrstev
   * skryté: `inner` = vnitřní / spodní hrana, `outer` = vnější / horní. Chybí = jen podle položky „Hranice vrstev“.
   */
  readonly line?: LayerEdge;
}

/** Hrana vrstvy s vlastní čárou: vnitřní / spodní, nebo vnější / horní. */
export type LayerEdge = 'inner' | 'outer';
export const LAYER_LINES: readonly LayerEdge[] = ['inner', 'outer'];

/** Vrstva v ostění otvoru: zalomí se k rámu, nebo skončí na hraně otvoru. */
export type LayerReveal = 'wrap' | 'stop';
export const LAYER_REVEALS: readonly LayerReveal[] = ['wrap', 'stop'];

/** Druh proměnné vrstvy: spádová (lichoběžníková stěna), vyrovnávací (jen deska). */
export type LayerVariable = 'slope' | 'level';

export type LayerOverhang = 'continue' | 'rafters' | 'stop';
export const LAYER_OVERHANGS: readonly LayerOverhang[] = ['continue', 'rafters', 'stop'];

/**
 * Výškový pás typu stěny (základ 10): od spodku stěny nahoru, `height` mm vysoký,
 * `null` = až do vršku stěny (poslední pás). Pás tedy leží „od“ součtu předchozích „do“ +height.
 */
export interface HeightBand {
  readonly height: number | null;
  /** Skladba pásu (krok 3 editoru typů); `layers` je její kopie, drží ji `composition/store.ts`. */
  readonly compositionId?: Id;
  readonly layers: readonly WallLayer[];
  /**
   * Posun pásu proti hlavnímu (nejvyššímu) pásu v mm: + ven, − dovnitř. Chybí = jádra stojí nad sebou
   * (Revit skládaná stěna „odsazení“).
   */
  readonly offset?: number;
}

/** Které povrchové vrstvy zahnou přes konec: žádné, vnější, vnitřní, obě (Revit „Wrapping“). */
export type LayerWrap = 'none' | 'exterior' | 'interior' | 'both';
export const LAYER_WRAPS: readonly LayerWrap[] = ['none', 'exterior', 'interior', 'both'];

/** Typ stěny = seznam výškových pásů; nejvyšší je hlavní, patří mu referenční čára. */
export interface WallType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu (plán stěn Z8) – krátké označení skladby v půdorysu a v legendě, např. „S1“. */
  readonly mark: string;
  readonly bands: readonly HeightBand[];
  /** Vlastnosti typu (plán stěn Z7): funkce, nosná, vnější, požár, akustika. */
  readonly properties: WallProperties;
  /** Zahnutí povrchů do otvoru; chybí = obě strany. */
  readonly wrapOpenings?: LayerWrap;
  /** Zahnutí povrchů přes volný konec; chybí = obě strany. */
  readonly wrapEnds?: LayerWrap;
  /** Původ v knihovně typů (základ 21); kopie vytvořená v projektu ho nemá. */
  readonly source?: LibraryRef;
}
