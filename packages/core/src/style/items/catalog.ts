// Katalog položek kresby (návrh nastavení zobrazení 2.2): každý druh prvku má katalog ve své složce
// (`<druh>/draw-items.ts`), tady se jen sbírají. Nová položka = řádek v katalogu druhu; nový druh = řádek zde.
// Okno Nastavení zobrazení, příkaz display.setItems, dotaz display.items i schéma balíčku se generují odsud.
import { CEILING_ITEMS } from '../../ceiling/draw-items.ts';
import { CEILING_FIXTURE_ITEMS } from '../../ceiling-fixture/draw-items.ts';
import { FOOTING_ITEMS } from '../../footing/draw-items.ts';
import { HATCH_ITEMS } from '../../hatch/draw-items.ts';
import { COVERING_ITEMS } from '../../covering/draw-items.ts';
import { BEAM_ITEMS } from '../../beam/draw-items.ts';
import { CABINET_ITEMS } from '../../cabinet/draw-items.ts';
import { ITEM_DRAW_ITEMS } from '../../item/draw-items.ts';
import { ELECTRO_DRAW_ITEMS } from '../../electro/draw-items.ts';
import { PLAN_COVER_ITEMS } from '../../plan-cover/draw-items.ts';
import { WORKTOP_ITEMS } from '../../worktop/draw-items.ts';
import { DIMENSION_ITEMS } from '../../dimension/draw-items.ts';
import { OPENING_ITEMS } from '../../opening/draw-items.ts';
import { RAILING_ITEMS } from '../../railing/draw-items.ts';
import { ROOF_ITEMS } from '../../roof/draw-items.ts';
import { ROOM_ITEMS } from '../../room/draw-items.ts';
import { SECTION_ITEMS } from '../../section/draw-items.ts';
import { SLAB_OPENING_ITEMS } from '../../slab-opening/draw-items.ts';
import { SLAB_ITEMS } from '../../slab/draw-items.ts';
import { STAIR_ITEMS } from '../../stair/draw-items.ts';
import { WALL_ITEMS } from '../../wall/draw-items.ts';
import { WINDOW_ITEMS } from '../../window/draw-items.ts';
import { ROOF_WINDOW_ITEMS } from '../../roof-window/draw-items.ts';
import { SITE_ITEMS } from '../../site-plan/draw-items.ts';
import { TERRAIN_ITEMS } from '../../terrain/drawing/draw-items.ts';
import { LEVEL_DIM_ITEMS } from '../../level-dim/draw-items.ts';
import { COMPOSITION_TAG_ITEMS } from '../../composition-tag/draw-items.ts';
import { TAG_ITEMS } from '../../tag/draw-items.ts';
import { TEXT_ITEMS } from '../../drafting/draw-items.ts';
import type { DrawItem } from './types.ts';

/** Všechny položky v pořadí skupin okna Nastavení zobrazení. */
const ALL = [
  ...WALL_ITEMS,
  ...SLAB_ITEMS,
  ...SLAB_OPENING_ITEMS,
  ...ROOF_ITEMS,
  ...HATCH_ITEMS,
  ...COVERING_ITEMS,
  ...OPENING_ITEMS,
  ...WINDOW_ITEMS,
  ...ROOF_WINDOW_ITEMS,
  ...STAIR_ITEMS,
  ...RAILING_ITEMS,
  ...CABINET_ITEMS,
  ...ITEM_DRAW_ITEMS,
  ...ELECTRO_DRAW_ITEMS,
  ...WORKTOP_ITEMS,
  ...PLAN_COVER_ITEMS,
  ...DIMENSION_ITEMS,
  ...LEVEL_DIM_ITEMS,
  ...COMPOSITION_TAG_ITEMS,
  ...TAG_ITEMS,
  ...TEXT_ITEMS,
  ...BEAM_ITEMS,
  ...ROOM_ITEMS,
  ...SECTION_ITEMS,
  ...FOOTING_ITEMS,
  ...CEILING_ITEMS,
  ...CEILING_FIXTURE_ITEMS,
  ...TERRAIN_ITEMS,
  ...SITE_ITEMS,
] as const;

/** Klíč položky kresby – generátor smí použít jen klíč z katalogu (hlídá kontrola typů). */
export type ItemKey = (typeof ALL)[number]['key'];

export const DRAW_ITEMS: readonly DrawItem[] = ALL;
export const DRAW_ITEM_KEYS: readonly string[] = ALL.map((i) => i.key);

const byKey = new Map<string, DrawItem>(ALL.map((i) => [i.key, i]));
/** Záznam katalogu; neznámý klíč = undefined (data ze souboru nebo od AI). */
export const drawItem = (key: string): DrawItem | undefined => byKey.get(key);
export const isItemKey = (key: string): key is ItemKey => byKey.has(key);

/** Skupiny v pořadí katalogu (levý sloupec okna). */
export const DRAW_ITEM_GROUPS: readonly string[] = [...new Set(ALL.map((i) => i.group))];
