// Volby zobrazení okna ze spodní lišty (koncepce rozhraní, část 2 G): nejsou data pohledu ani modelu,
// platí pro obrazovku tohoto uživatele (jako On-Screen View Options v Archicadu).
import { traceStoreyOf, type Id, type Model, type TraceLook, type TraceRef } from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';

/** Okno pohledu: který pohled ukazuje a jeho výřez. */
import type { ViewTab } from './tabs.ts';

/** Podíl horního okna, když jsou okna pod sebou (maketa Dvě okna podhledu). */
export const STACK_SPLIT = 0.55;

export interface WindowState {
  viewId: Id;
  readonly viewport: Viewport;
  /** Okno ukazuje řez / pohled (fasádu) místo půdorysu; null / chybí = půdorys `viewId`. */
  sectionId?: Id | null;
  /** Okno ukazuje pohled Situace (má jiné souřadnice než půdorys); přednost před řezem. */
  siteViewId?: Id | null;
  /** Okno ukazuje rozvinutý pohled místnosti (výkres obkladu); přednost před řezem. */
  roomElevationId?: Id | null;
  /** Okno ukazuje rozvinutý pas (základy Z3, session/footing-along.ts); přednost před řezem. */
  footingId?: Id | null;
  /** Okno ukazuje editor skříně (navrh-editor-skrine E1); přednost před rozvinutým pohledem. */
  cabinetEditorId?: Id | null;
  /** Okno ukazuje editor sestavy nábytku (A5d); otevřený kus v ní je `cabinetEditorId`. */
  assemblyEditorId?: Id | null;
  /** Okno ukazuje editor vlastní šablony předmětu (PS6). */
  templateEditorId?: Id | null;
  /** Okno ukazuje výkaz / výpis (tabulku) místo půdorysu; přednost před řezem. */
  scheduleId?: Id | null;
  /** Okno ukazuje výkres (list s razítkem, výkresy V2); přednost před vším ostatním. */
  sheetId?: Id | null;
  /** Záložky pohledů okna (session/tabs.ts); chybí = jen to, co okno ukazuje. */
  tabs?: ViewTab[];
}

export type { TraceRef };

export interface ScreenOptions {
  /** Přichytávání k bodům prvků (S). */
  snap: boolean;
  /** Pomocné prvky: vodicí čáry a body. */
  guides: boolean;
  /** Krok kurzoru mimo body prvků (mm); 0 = vypnuto. */
  step: number;
  /** Krok úhlu při otáčení (°, Otočit a radiální Pole; Shift = volný úhel). */
  rotateStep: number;
  /** Krok rastru (F9, ED2): kurzor skáče po uzlech rastru; zobrazení rastru (F7) je zvlášť. */
  gridSnap: boolean;
  /** Ortho (F8, ED2): kreslí se jen vodorovně a svisle; Shift ho dočasně obrátí (AutoCAD). */
  ortho: boolean;
  /** Polární úhly (F10, ED2): přichytávání k úhlům po krocích; vypnuto = volný úhel. */
  polar: boolean;
  /** Skutečná tloušťka čar (jinak vlasové). */
  trueWeight: boolean;
  /** Izolovat popisy: model v polotónu a nevybíratelný. */
  isolate: boolean;
  /** Odhalit: skryté prvky purpurově a vybíratelné. */
  reveal: boolean;
  /** Karta prvku po podržení myši nad prvkem (vypínač ve spodní liště). */
  infoCards: boolean;
  /** Trasování: šedý odkaz jiného podlaží; `snap` = přichytávat i k prvkům odkazu (výchozí zapnuto). */
  trace: TraceOptions;
}

export interface TraceOptions {
  on: boolean;
  ref: TraceRef;
  intensity: 'weak' | 'mid' | 'strong';
  over: boolean;
  snap: boolean;
}

export const DEFAULT_TRACE: TraceOptions = {
  on: false,
  ref: 'below',
  intensity: 'mid',
  over: false,
  snap: true,
};

export const DEFAULT_SCREEN: ScreenOptions = {
  snap: true,
  guides: true,
  step: 0,
  rotateStep: 45,
  gridSnap: false,
  ortho: false,
  polar: true,
  trueWeight: true,
  isolate: false,
  reveal: false,
  infoCards: true,
  trace: DEFAULT_TRACE,
};

/**
 * Barvy odkazu podle intenzity (nastavení obrazovky, ne generátor – základ 11): čáry a texty šedou, výplně
 * a šrafy plnou světlejší šedou (Archicad „odkaz v barvě“, Revit Underlay polotón; STAV-rozhrani).
 */
export const TRACE_LOOK: Readonly<Record<TraceOptions['intensity'], TraceLook>> = {
  weak: { line: '#c8c8c8', fill: '#f2f2f2' },
  mid: { line: '#a0a0a0', fill: '#e6e6e6' },
  strong: { line: '#787878', fill: '#d6d6d6' },
};

/** Podlaží odkazu, ke kterému se přichytává (trasování zapnuté a přichytávání k odkazu zapnuté), nebo null. */
export function traceSnapId(s: { model: Model; storeyId: Id; screen: ScreenOptions }): Id | null {
  const t = s.screen.trace;
  return t.on && t.snap ? traceStoreyOf(s.model, s.storeyId, t.ref) : null;
}
