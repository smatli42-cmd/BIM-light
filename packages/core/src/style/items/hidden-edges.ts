// Skryté hrany v pohledech a řezech (katalog-pohledy-styly-zobrazeni, Otevřené: režim „skryté hrany“; pokyn
// uživatele 2026-12-17 u lamelového obkladu): jedna volba stylu „kreslit čárkovaně / nekreslit“ nad položkami
// kresby, které kreslí hrany zakryté bližším tělesem. Žádné nové pole formátu – volba zapisuje viditelnost
// těchto položek do stylu (nebo místně do pohledu), takže je přenositelná se stylem (základ 31) a kresba dál
// jde jen přes funkci grafiky (`g.item()`, základ 11). Revit: parametr pohledu Show Hidden Lines (All / None).
import type { GraphicView } from '../../view/types.ts';
import type { DisplaySettings, Style } from '../types.ts';
import type { ItemKey } from './catalog.ts';
import type { ItemPatches } from './store.ts';
import { styleItemRows, viewItemRows, type ItemRow } from './table.ts';

/**
 * Položky „zakrytá hrana“ v řezu a pohledu: hrany schodiště za rovinou řezu zakryté vlastním průřezem
 * a dílce nábytku za bližším dílcem (police za dvířky, lamely, spotřebič za čelem). Značka otevírání křídla
 * od pozorovatele (window.viewOpeningBack) sem nepatří – je to značka okna, ne zakrytá hrana tělesa.
 */
export const HIDDEN_EDGE_KEYS = [
  'section.hiddenEdge',
  'cabinet.viewHidden',
] as const satisfies readonly ItemKey[];

/** Volba: kreslit zakryté hrany čárkovaně (význam čáry „zakrytá hrana“), nebo je nekreslit vůbec. */
export type HiddenEdgeMode = 'dashed' | 'off';
/** Stav ve stylu nebo pohledu: `mixed` = položky se liší (upravené jednotlivě v tabulce). */
export type HiddenEdgeState = HiddenEdgeMode | 'mixed';

export const HIDDEN_EDGE_NAMES: Readonly<Record<HiddenEdgeState, string>> = {
  dashed: 'Kreslit čárkovaně',
  off: 'Nekreslit',
  mixed: 'Různě',
};

/** Úprava položek pro volbu; null = vrátit na výchozí hodnotu podrobnosti stylu. */
export function hiddenEdgePatches(mode: HiddenEdgeMode | null): ItemPatches {
  const value = mode === null ? null : { visible: mode === 'dashed' };
  return Object.fromEntries(HIDDEN_EDGE_KEYS.map((k) => [k, value === null ? { visible: null } : value]));
}

function stateOf(rows: readonly ItemRow[]): HiddenEdgeState {
  const keys: readonly string[] = HIDDEN_EDGE_KEYS;
  const seen = rows.filter((r) => keys.includes(r.def.key)).map((r) => r.spec.visible.value);
  if (seen.every((v) => v)) return 'dashed';
  return seen.every((v) => !v) ? 'off' : 'mixed';
}

/** Stav volby ve stylu (podrobnost stylu + hodnoty stylu). */
export const styleHiddenEdges = (display: DisplaySettings, style: Style): HiddenEdgeState =>
  stateOf(styleItemRows(display, style));

/** Stav volby v pohledu nebo řezu (styl + místní úprava pohledu). */
export const viewHiddenEdges = (display: DisplaySettings, view: GraphicView): HiddenEdgeState =>
  stateOf(viewItemRows(display, view));

/** Souhrn přes všechny styly (přepínač okna Nastavení zobrazení). */
export function allStylesHiddenEdges(display: DisplaySettings): HiddenEdgeState {
  const states = new Set(Object.values(display.styles).map((s) => styleHiddenEdges(display, s)));
  return states.size === 1 ? ([...states][0] as HiddenEdgeState) : 'mixed';
}
