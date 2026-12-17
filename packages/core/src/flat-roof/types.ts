// Spád ploché střechy (návrh plocha-strecha P1, rozhodnutí uživatele 2026-12-12: plochá střecha = deska
// s funkcí Střecha). Spád dělá jedna proměnná vrstva skladby (`variable`, jako Variable v Revitu): spodek
// desky zůstává rovný, vrstvy nad spádovou vrstvou jdou se sklonem. Spád se zadává v %, výšky se dopočítají.

import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';

/** Druh spádu: k vpustem (obrácené jehlany), rovina (pultový), bez spádu. */
export type DrainageMode = 'drains' | 'plane' | 'none';
export const DRAINAGE_MODES: readonly DrainageMode[] = ['drains', 'plane', 'none'];

/** Spád desky ploché střechy (uloženo v desce). */
/**
 * Pás u okraje střechy (plocha-strecha P4): kačírek kolem zelené střechy jako odvozená zóna – obrys desky
 * odsazený dovnitř o šířku; vegetace je zbytek plochy (Rozhodl Code P4 4).
 */
export interface EdgeStrip {
  /** Šířka pásu od okraje desky (mm, > 0). */
  readonly width: number;
  /** Materiál pásu (výchozí kačírek). */
  readonly materialId: Id;
}

export interface SlabDrainage {
  readonly mode: DrainageMode;
  /** Spád hlavních ploch v % (výchozí 2 %). */
  readonly slope: number;
  /**
   * Nejmenší tloušťka spádové vrstvy (u vpusti / u nižší hrany) v mm; chybí = tloušťka vrstvy v typu
   * (jako Variable v Revitu: tloušťka v typu je ta nejmenší).
   */
  readonly minThickness?: number;
  /** Rovina: směr stékání v půdorysu (stupně, 0 = +x, proti směru hodin). */
  readonly direction?: number;
  /** K vpustem: natočení rastru jehlanů (stupně); chybí = podle nejdelší hrany obrysu. */
  readonly angle?: number;
  /** Ruční dělicí čáry spádu (P3: hřbet, úžlabí, kontraspád – Revit Split Line, ale zadané spádem). */
  readonly lines?: readonly DrainageLine[];
}

/**
 * Druh dělicí čáry spádu (STAV-plocha-strecha P3, bod 8): valley = úžlabí (voda z boků k čáře a po ní
 * k nižšímu konci), counter = kontraspád u překážky (počítá se jako úžlabí), ridge = hřbet (rozháněcí klín,
 * vodorovný, boky se spádem).
 */
export type DrainageLineKind = 'valley' | 'counter' | 'ridge';
export const DRAINAGE_LINE_KINDS: readonly DrainageLineKind[] = ['valley', 'counter', 'ridge'];

export interface DrainageLine {
  readonly kind: DrainageLineKind;
  readonly a: Vec2;
  readonly b: Vec2;
  /**
   * Spád v %: u úžlabí a kontraspádu podél čáry (chybí = hlavní spád / √2, jako úžlabí jehlanu), u hřbetu
   * spád boků (chybí = 10 %, rozháněcí klín).
   */
  readonly slope?: number;
}

/** Výchozí spád hlavních ploch (%) – praxe a nejčastější spád klínů (návrh plocha-strecha 2.1). */
export const DEFAULT_DRAINAGE_SLOPE = 2;
/** Nejmenší a největší zadatelný spád (%): plochá střecha je do 5° (≈ 8,7 %), klíny EPS nejvýš 6 %. */
export const MIN_DRAINAGE_SLOPE = 0;
export const MAX_DRAINAGE_SLOPE = 8.7;

/**
 * Vpusť ploché střechy (návrh plocha-strecha P1, Rozhodl Code 6): samostatný prvek hostovaný v desce
 * (IfcWasteTerminal ROOFDRAIN), bod v půdorysu. Typy vpustí (druh, výrobce) až v P3, zatím jen DN.
 */
export interface Drain {
  readonly id: Id;
  readonly ifcClass: 'IfcWasteTerminal';
  readonly category: 'slab';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  /** Deska (s funkcí Střecha), ve které vpusť leží. */
  readonly hostId: Id;
  /** Poloha v půdorysu (mm). */
  readonly point: Vec2;
  /** Jmenovitá světlost (DN, mm); s typem platí DN typu. */
  readonly diameter: number;
  /** Typ vpusti (P3, `model.drainTypes`); chybí = bez typu. */
  readonly typeId?: Id;
}

/** Druh vpusti (návrh plocha-strecha 3): jednoúrovňová, dvouúrovňová, vyhřívaná, podtlaková. */
export type DrainKind = 'single' | 'double' | 'heated' | 'siphonic';
export const DRAIN_KINDS: readonly DrainKind[] = ['single', 'double', 'heated', 'siphonic'];
export const DRAIN_KIND_NAMES: Readonly<Record<DrainKind, string>> = {
  single: 'jednoúrovňová',
  double: 'dvouúrovňová',
  heated: 'vyhřívaná',
  siphonic: 'podtlaková',
};

/** Typ vpusti (P3, Rozhodl Code 1): název = značka ve výkresu a výkazu (V1, V2…), druh a DN. */
export interface DrainType {
  readonly id: Id;
  readonly name: string;
  readonly kind: DrainKind;
  readonly diameter: number;
}

/** Hranice kontroly odvodnění v projektu (P3, akceptační list 7); chybí = výchozí. */
export interface DrainageRules {
  /** Nejmenší spád hlavních ploch (%), ČSN 73 1901: 1° ≈ 1,75 %. */
  readonly minSlope: number;
  /** Nejmenší spád úžlabí (%). */
  readonly minValleySlope: number;
  /** Nejmenší odstup vpusti od atiky a prostupu (mm). */
  readonly clearance: number;
  /** Největší plocha k vpusti DN 100 (m²); u jiného DN úměrně ploše průřezu (Rozhodl Code P3-4). */
  readonly areaPerDrain: number;
}

export const DEFAULT_DRAINAGE_RULES: DrainageRules = {
  minSlope: 1.75,
  minValleySlope: 0.5,
  clearance: 1000,
  areaPerDrain: 250,
};

/** Výchozí světlost vpusti DN 100 (návrh plocha-strecha 3). */
export const DEFAULT_DRAIN_DIAMETER = 100;
