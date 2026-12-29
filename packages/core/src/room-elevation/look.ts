// Grafika výkresu obkladu vždy přes funkci grafiky (základy 11, 30, 32): obrys místnosti perem řezu
// (fakta místnosti), zóny, hranice zón a počátek perem pohledu (fakta úpravy), spáry perem vrstev s barvou
// spáry typu jako vlastní výchozí grafikou (patro 1, jako v půdorysu), otvory podle faktů otvoru, kóty
// a texty podle kategorie kót. Úzký řez má vlastní výchozí výplň (patro 1) – pravidlo nebo styl ji přepíše.
import type { Stroke } from '../drawing/primitives.ts';
import { coveringFacts } from '../covering/color.ts';
import type { CoveringType } from '../covering/types.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import type { Opening } from '../opening/types.ts';
import { stampLook } from '../room/stamp-look.ts';
import { roomFacts } from '../room/draw.ts';
import type { Room } from '../room/types.ts';
import { annotationFacts } from '../section/facts.ts';
import { itemFacts } from '../item/draw-view.ts';
import type { Item } from '../item/types.ts';
import { FINISH_ITEM_KEY } from '../hatch/draw-items.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { finishJoint } from '../style/hatch-graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { RoomElevation } from './types.ts';
import { coveringTile } from '../covering/look.ts';

/**
 * Výchozí výplň stěn orientačního půdorysu (vlastní výchozí grafika, patro 1): jednotná šedá bez šrafy. Půdorys
 * je 2D kresba pohledu (kategorie 2D kresba), ne řez stěnami – styl stěn (šrafa materiálu) na něj nepůsobí.
 */
export const KEY_PLAN_FILL = '#d4d4d4';

/** Vývody podle druhu vody (vlastní výchozí grafika, patro 1): teplá červeně, studená modře, odpad zeleně. */
export const OUTLET_COLOR = { hot: '#c0392b', cold: '#1f6feb', drain: '#2e7d32' } as const;
/** Předmět zakryje obklad za sebou: bílá pohledová plocha (vlastní výchozí grafika, patro 1). */
export const FIXTURE_FACE = '#ffffff';
/** Sklo sprchy: průhledná modrá plocha, obklad za ním je vidět (vlastní výchozí grafika, patro 1; maketa). */
export const GLASS_FACE = { surfaceColor: '#2463eb', surfaceTransparency: 92 } as const;

/** Výchozí výplň úzkého řezu (vlastní výchozí grafika, patro 1): světle červená jako upozornění. */
export const NARROW_CUT_FILL = '#f4b4a8';

export const strokeOf = (e: ResolvedEffect, pen: number): Stroke => ({
  pen,
  color: e.lineColor,
  lineType: e.lineType,
});

/** Efekty pohledu pro jednu místnost (počítá se jednou na typ). */
export function elevationLook(model: Model, view: RoomElevation, room: Room) {
  const g = (f: Parameters<typeof resolveGraphics>[2]) => resolveGraphics(model.display, view, f).effect;
  const types = new Map<string, ReturnType<typeof typeLook>>();
  const typeLook = (t: CoveringType) => {
    const base = coveringFacts(room, t);
    const tile = coveringTile(model, t);
    const joint = resolveGraphics(
      model.display,
      view,
      tile ? { ...base, ownDefault: { lineColor: tile.jointColor } } : base,
    );
    return {
      line: g(base),
      // null = spárořez skrytý vrstvou Úpravy povrchů nebo položkou hatch.finish (H1c, připomínka 13. 12.).
      joint: finishJoint(joint.effect, joint.itemState(FINISH_ITEM_KEY)),
      narrow: g({ ...base, ownDefault: { fillColor: NARROW_CUT_FILL } }),
    };
  };
  const own = resolveGraphics(model.display, view, { ...roomFacts(model, room), ownDefault: {} });
  return {
    room: own.effect,
    stamp: stampLook(own),
    annotation: g(annotationFacts(view.id, 'dimension')),
    opening: (o: Opening) => g(openingFacts(model, o)),
    /** Zařizovací předmět v pohledu na stěnu: hrany a pera jako v řezu, plocha neprůhledná. */
    fixture: (it: Item) =>
      resolveGraphics(model.display, view, {
        ...itemFacts(model, it),
        ownDefault: { surfaceColor: FIXTURE_FACE },
        ownDefaultSource: 'předmět ve výkresu obkladu',
      }),
    /** Skleněný díl předmětu (zástěna, dveře sprchy). */
    glass: (it: Item) =>
      resolveGraphics(model.display, view, {
        ...itemFacts(model, it),
        ownDefault: GLASS_FACE,
        ownDefaultSource: 'sklo ve výkresu obkladu',
      }),
    outlet: (kind: keyof typeof OUTLET_COLOR) =>
      g({
        ...annotationFacts(view.id, 'drawing-2d'),
        ownDefault: { lineColor: OUTLET_COLOR[kind], fillColor: OUTLET_COLOR[kind] },
        ownDefaultSource: 'vývod vody a odpadu',
      }),
    keyPlan: g({
      ...annotationFacts(view.id, 'drawing-2d'),
      ownDefault: { fillColor: KEY_PLAN_FILL },
      ownDefaultSource: 'orientační půdorys',
    }),
    type(t: CoveringType) {
      const hit = types.get(t.id);
      if (hit) return hit;
      const l = typeLook(t);
      types.set(t.id, l);
      return l;
    },
  };
}

export type ElevationLook = ReturnType<typeof elevationLook>;
