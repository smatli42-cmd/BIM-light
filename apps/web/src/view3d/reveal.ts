// Zobrazit skryté prvky ve 3D (Revit žárovka „Zobrazit skryté prvky“): trvale skryté prvky pohledu se
// ukážou červeně, ostatní bledě a průhledně; klik na červený prvek ho odkryje (view.unhideElements).
// Jen vzhled okna – model ani pohled se nemění, dokud uživatel neodkryje.
import {
  hiddenBySet,
  isHiddenBySet,
  isHiddenInView,
  type Id,
  type Model,
  type View3d,
} from '@bim-light/core';
import { hiddenIn, unhideInSet, unhideInView } from '../session/hidden.ts';
import type { Session } from '../session/session.ts';
import type { Solid } from '@bim-light/core/solids-3d';
import { view3d } from './state.ts';

export interface RevealColors {
  /** Skrytý prvek (Revit: purpurová, tady červená – ve WebGL čitelnější na bílém i tmavém podkladu). */
  readonly hidden: string;
  /** Ostatní prvky, potlačené. */
  readonly ghost: string;
}

/** Krytí skrytých (výrazné) a ostatních (bledé, aby byly skryté prvky vidět i uvnitř). */
const HIDDEN_OPACITY = 0.85;
const GHOST_OPACITY = 0.18;

/** 3D pohled bez trvalého skrytí: tělesa pro režim Zobrazit skryté (dočasné skrytí platí dál). */
export const unhiddenView = (v: View3d): View3d => ({ ...v, hiddenElements: [] });

const unhidden = new WeakMap<Model, Model>();
/** Model, ve kterém nic neskrývá ani sada (tamtéž); k témuž modelu tentýž, ať platí mezipaměti podle modelu. */
export function unhiddenModel(m: Model): Model {
  const { setHidden, ...rest } = m;
  if (!setHidden) return m;
  const known = unhidden.get(m) ?? rest;
  unhidden.set(m, known);
  return known;
}

/** Co jde v režimu Zobrazit skryté odkrýt klikem: skryté v pohledu i sadou. */
export const revealedIds = (m: Model, v: View3d): readonly Id[] => [
  ...(v.hiddenElements ?? []),
  ...hiddenBySet(m, v.styleId),
];

/** Klik na červený prvek ho odkryje tam, kde je skrytý: v pohledu, jinak v sadě. */
export const unhideRevealed = (s: Session, v: View3d, id: Id): boolean =>
  hiddenIn(s, v.id).includes(id) ? unhideInView(s, v.id, [id]) : unhideInSet(s, v.styleId, [id]);

/** Přebarví tělesa: skryté v pohledu červeně, ostatní bledě. */
export function revealSolids(model: Model, v: View3d, solids: readonly Solid[], c: RevealColors): Solid[] {
  return solids.map((x) =>
    isHiddenInView(model, v.hiddenElements, x.elementId) || isHiddenBySet(model, v, x.elementId)
      ? { ...x, color: c.hidden, opacity: HIDDEN_OPACITY }
      : { ...x, color: c.ghost, opacity: GHOST_OPACITY },
  );
}

/**
 * Režim Upravit skupinu (skupiny-rozbor 10): tělesa mimo upravovanou skupinu průsvitná; s `grey` (maketa menu
 * skupiny A, ?flags=menu-skupiny) plná jednou šedou bez materiálu – povrchy ani šrafy na ně nepadnou.
 */
export function editedSolids(
  solids: readonly Solid[],
  ids: ReadonlySet<string> | null,
  grey?: string,
): Solid[] {
  if (!ids) return [...solids];
  const rest = (x: Solid): Solid =>
    grey ? { ...x, color: grey, opacity: 1, materialId: null } : { ...x, opacity: GHOST_OPACITY };
  return solids.map((x) => (ids.has(x.elementId) ? x : rest(x)));
}

/** Zapne / vypne režim Zobrazit skryté prvky (druhý klik na žárovku). */
export function toggleReveal(s: Session) {
  const st = view3d(s);
  st.reveal = !st.reveal;
  s.changed();
}

/** Esc: ukončí režim Zobrazit skryté prvky; vrací true, když byl zapnutý. */
export function endReveal(s: Session): boolean {
  const st = view3d(s);
  if (!st.reveal) return false;
  st.reveal = false;
  s.changed();
  return true;
}
