// Kresba pohledu Situace (navrh-situace kap. 6): podklady v pořadí ze seznamu, nad nimi stavba s odstupy, čísla parcel,
// severka a uvedení zdroje. Barvy, pera a velikosti dává funkce grafiky (základy 11, 32).
import { group, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, viewBackdrops } from './backdrops.ts';
import { credit, north } from './corner.ts';
import { siteGraphics, type SiteCtx } from './draw-context.ts';
import { house, setbackBoxes, setbackDims } from './draw-house.ts';
import { addresses, cadastre, contours, image, imagesBox, streets } from './draw-map.ts';
import { boundaries, callout, number, numberSizes, plotFills } from './draw-parcels.ts';
import { utilities, zones } from './draw-utilities.ts';
import { boxOf, northAngle, planFrame, toPlan, type PlanBox } from './frame.ts';
import { siteHouse } from './house.ts';
import { numberLayout, type NumberLayout } from './numbers.ts';
import {
  ADDRESSES,
  BOUNDARIES,
  CADASTRE,
  CONTOURS,
  isDrawn,
  NUMBERS,
  PLOTS,
  STREETS,
  UTILITIES,
  ZONES,
  type Backdrop,
  type DrawnBackdrop,
} from './types.ts';

export { siteGraphics } from './draw-context.ts';
export { numberSizes } from './draw-parcels.ts';

/** Kresba pro obrazovku: texty zvětšené, ať jdou číst i z dálky; severku a zdroj ukazuje okno. Papír = bez voleb. */
export interface SiteScreen {
  readonly text: number;
}

/** Rozmístění čísel pohledu; vypnutá čísla = nic. `text` = zvětšení na obrazovce. */
export function siteNumbers(m: Model, view: View, text = 1): NumberLayout {
  const on = viewBackdrops(m, view).some((b) => b.id === NUMBERS && b.visible);
  const { normal, subject } = numberSizes(siteGraphics(m, view));
  return on
    ? numberLayout(m, view, { normal: normal * text, subject: subject * text })
    : { shown: [], dropped: [] };
}

/** Výřez kresby: ořez pohledu, jinak viditelné obrázky, jinak okolí stavby. */
export function siteFrame(m: Model, view: View): PlanBox | null {
  if (view.crop) return view.crop;
  const g = planFrame(m.project.georef, view.sitePlan);
  const ids = viewBackdrops(m, view).flatMap((b) => (b.visible ? [b.id] : []));
  const rings = (m.site?.parcels ?? []).flatMap((p) => p.rings[0]?.map((q) => toPlan(g, q)) ?? []);
  return imagesBox({ m, g }, ids) ?? boxOf(rings) ?? siteHouse(m, g)?.box ?? null;
}

/** Místo obsazené čísly parcel a kótami odstupů. */
const takenBoxes = (c: SiteCtx) => [
  ...siteNumbers(c.m, c.view, c.text).shown.map((n) => n.box),
  ...setbackBoxes(c),
];

const DRAW: Readonly<Record<DrawnBackdrop, (c: SiteCtx, b: Backdrop) => Primitive[]>> = {
  [NUMBERS]: (c, b) =>
    siteNumbers(c.m, c.view, c.text).shown.flatMap((n) => number(c, n, b.strength)),
  [BOUNDARIES]: boundaries,
  [PLOTS]: plotFills,
  [UTILITIES]: utilities,
  [ZONES]: zones,
  [CADASTRE]: cadastre,
  [CONTOURS]: contours,
  [STREETS]: (c, b) => streets(c, b, takenBoxes(c)),
  [ADDRESSES]: (c, b) => addresses(c, b, takenBoxes(c)),
}; // prettier-ignore

/** Kresba situace: odspodu podklady, stavba nad nimi; čísla nahoře v seznamu jdou i nad stavbu. */
export function drawSitePlan(m: Model, view: View, log?: SkipLog, screen?: SiteScreen): Primitive[] {
  const gx = siteGraphics(m, view);
  const g = planFrame(m.project.georef, view.sitePlan);
  const list = viewBackdrops(m, view).filter((b) => b.visible);
  const top = list[0]?.id === NUMBERS ? list[0] : null;
  const frame = siteFrame(m, view);
  const base = { m, view, gx, g, frame: view.crop, text: screen?.text ?? 1 };
  const out: Primitive[] = [];
  let onPhoto = false;
  const add = (b: Backdrop) => {
    const c = { ...base, onPhoto };
    if (isDrawn(b.id)) out.push(...DRAW[b.id](c, b));
    else {
      out.push(...image(c, b));
      // Technická mapa je průhledná: čísla a hranice nad ní světlý podklad nepotřebují.
      const { kind } = imageOfBackdrop(m, b.id) ?? {};
      onPhoto ||= kind !== 'network' && kind !== 'survey';
    }
  };
  if (gx.effect.visible) [...list].reverse().forEach((b) => b !== top && add(b));
  const c = { ...base, onPhoto };
  // Stavba z vadné stěny se vynechá, podklady zůstanou (draw-guard/skip-log.ts).
  out.push(...group(log, 'wall', () => [...house(c), ...setbackDims(c)]));
  if (gx.effect.visible) out.push(...callout(c));
  if (top && gx.effect.visible) add(top);
  if (!frame || screen) return out;
  const k = view.scale;
  out.push(
    ...north(gx, vec(frame.max.x - 11 * k, frame.max.y - 16 * k), 8 * k, northAngle(g)),
    ...credit(m, view, gx, frame),
  );
  return out;
}
