// Podprvky kresby (pokyn uživatele 2026-11-30) = rychlé volby „co je vidět“ v panelu Vrstvy. Od NZ1 jsou to
// položky katalogu kresby s příznakem `quick` (style/items/catalog.ts) a hodnoty leží v `style.items`
// a `view.local.items`; tento soubor je jen dřívější rozhraní nad novým úložištěm (příkazy style.setParts
// a view.setParts, dotaz style.parts, panel). Odstraní se s těmi příkazy v etapě NZ7.
import type { GraphicView } from '../view/types.ts';
import { DRAW_ITEMS, drawItem } from './items/catalog.ts';
import { itemVisibleInView } from './items/view-items.ts';
import type { DisplaySettings } from './types.ts';

export interface DrawingPart {
  readonly key: string;
  /** Skupina v panelu (Okna a dveře, …). */
  readonly group: string;
  readonly label: string;
  /** Co položka kreslí (pro AI a nápovědu). */
  readonly description: string;
  /** Výchozí stav ve Studii (hrubá podrobnost) a v Projektu (střední / jemná). */
  readonly study: boolean;
  readonly project: boolean;
}

export const DRAWING_PARTS: readonly DrawingPart[] = DRAW_ITEMS.filter((i) => i.quick).map((i) => ({
  key: i.key,
  group: i.group,
  label: i.label,
  description: i.description,
  study: i.defaults.coarse.visible !== false,
  project: i.defaults.medium.visible !== false,
}));

export const DRAWING_PART_KEYS = DRAWING_PARTS.map((p) => p.key);

export const drawingPart = (key: string): DrawingPart | undefined => DRAWING_PARTS.find((p) => p.key === key);

/** Výchozí stav položky pro podrobnost (hrubá = Studie, jinak Projekt). */
export function partDefault(key: string, coarse: boolean): boolean {
  const def = drawItem(key);
  if (!def) throw new Error(`Neznámá položka kresby ${key}`);
  return def.defaults[coarse ? 'coarse' : 'medium'].visible !== false;
}

/** Je položka kresby v pohledu vidět? Místní úprava pohledu > styl > výchozí podle podrobnosti. */
export const partVisible = (display: DisplaySettings, view: GraphicView, key: string): boolean =>
  itemVisibleInView(display, view, key);

/** Všechny rychlé volby s účinným stavem v pohledu (panel, dotaz pro AI). */
export const partsOfView = (display: DisplaySettings, view: GraphicView) =>
  DRAWING_PARTS.map((p) => ({ ...p, visible: partVisible(display, view, p.key) }));
