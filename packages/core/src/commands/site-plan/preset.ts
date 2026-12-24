// Předvolba výkresu C.1, C.2 a C.3 v pohledu Situace (navrh-situace 6.7, S2 body 1 a 2): zapne podklady, jejich sílu
// a pořadí, úpravu kresby, měřítko a výřez podle listu. Nic nestahuje; co v projektu chybí, jen oznámí.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { frameRect } from '../../sheet/formats.ts';
import { imageOfBackdrop, planOf, viewBackdrops } from '../../site-plan/backdrops.ts';
import { boxesMeet, boxToPlan, planFrame, toPlan, type PlanBox } from '../../site-plan/frame.ts';
import { siteCenter } from '../../site-plan/house.ts';
import { imageRank, sitePreset, slotOf, type SitePreset } from '../../site-plan/presets.ts';
import { SITE_SHEETS, siteSheetOf, type SiteSheet } from '../../site-plan/sheets.ts';
import {
  BOUNDARIES,
  CADASTRE,
  CONTOURS,
  DRAWN_BACKDROPS,
  isDrawn,
  NUMBERS,
  type Backdrop,
  type SitePlan,
  type SitePresetKey,
} from '../../site-plan/types.ts';
import type { JtskBox } from '../../terrain/types.ts';
import type { View } from '../../view/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { refitSheets } from './refit.ts';
import { GROUP, siteViewOf } from './view.ts';

export const PRESET: JsonSchema = S.enumOf(
  SITE_SHEETS.map((s) => s.key),
  'předvolba výkresu: c1 = širší vztahy 1:2000, c2 = katastrální situace 1:500, c3 = koordinační situace 1:200',
);

/** Výřez pohledu: celé pole listu v měřítku, stavba vlevo od razítka. */
function frameOf(m: Model, plan: SitePlan, sheet: SiteSheet): PlanBox | null {
  const center = siteCenter(m);
  if (!center) return null;
  const { w, h } = frameRect(sheet.format);
  const c = toPlan(planFrame(m.project.georef, plan), center);
  const [x, dx, dy] = [c.x + sheet.shift * 1000, (w * sheet.scale) / 2, (h * sheet.scale) / 2];
  return { min: { x: x - dx, y: c.y - dy }, max: { x: x + dx, y: c.y + dy } };
}

/** Leží podklad ve výřezu pohledu? Stažený z jiného místa se nepočítá. */
const inFrame = (m: Model, view: View, box: JtskBox) =>
  !view.crop || boxesMeet(boxToPlan(planFrame(m.project.georef, view.sitePlan), box), view.crop);

function backdropsOf(m: Model, view: View, preset: SitePreset): Backdrop[] {
  // Území bez digitální mapy: kresbu katastru zastoupí její obrázek, čísla jsou v něm.
  // Kde výřez zasahuje i do digitálního, ukáže se obojí: obrázek pod čarami.
  const drawn = !!m.site?.cadastre && inFrame(m, view, m.site.cadastre.box);
  const partly = !!m.site?.areas?.some((a) => !a.digital);
  const picture = preset.look[CADASTRE].visible && (!drawn || partly);
  const hasPicture =
    picture && !!m.site?.images.some((i) => i.kind === 'cadastre' && inFrame(m, view, i.box));
  const rank = (id: string) =>
    isDrawn(id) ? DRAWN_BACKDROPS.indexOf(id) : 100 + imageRank(imageOfBackdrop(m, id));
  return viewBackdrops(m, view)
    .map((b): Backdrop => {
      const slot = isDrawn(b.id) ? b.id : slotOf(imageOfBackdrop(m, b.id));
      const look = { id: b.id, ...preset.look[slot] };
      if (hasPicture && slot === 'cadastreImage') return { ...look, visible: true };
      return hasPicture && !drawn && slot === NUMBERS ? { ...look, visible: false } : look;
    })
    .sort((a, b) => rank(a.id) - rank(b.id));
}

/** Čeho se výkresu nedostává: podklady předvolby, které v projektu nejsou. */
function missing(m: Model, preset: SitePreset, list: readonly Backdrop[]): string[] {
  const have = (slot: string) =>
    list.some((b) => b.id === slot || (!isDrawn(b.id) && slotOf(imageOfBackdrop(m, b.id)) === slot));
  const wants: [string, string, string?][] = [
    [BOUNDARIES, 'parcely'],
    [CADASTRE, 'katastrální mapa', 'cadastreImage'],
    ['map', 'topografická mapa'],
    [CONTOURS, 'terén pro vrstevnice'],
  ];
  return wants.flatMap(([slot, name, or]) => {
    const wanted = preset.look[slot as keyof SitePreset['look']].visible;
    return wanted && !have(slot) && !(or && have(or)) ? [name] : [];
  });
}

export function applyPreset(m: Model, view: View, key: SitePresetKey) {
  const preset = sitePreset(key) ?? fail('invalid', `Předvolba ${key} neexistuje`);
  const sheet = siteSheetOf(key);
  const plan: SitePlan = { ...planOf(view), preset: key };
  const crop = frameOf(m, plan, sheet) ?? view.crop;
  const backdrops = backdropsOf(m, { ...view, ...(crop && { crop }), sitePlan: plan }, preset);
  const { items = {}, ...local } = view.local;
  const other = Object.entries(items).filter(([k]) => !k.startsWith('site.'));
  const next: View = {
    ...view,
    scale: sheet.scale,
    crop,
    local: { ...local, items: { ...Object.fromEntries(other), ...preset.items } },
    sitePlan: { ...plan, backdrops },
  };
  const gone = missing(m, preset, backdrops);
  const notes = gone.length ? [`Výkresu ${sheet.mark} chybí: ${gone.join(', ')}.`] : [];
  return { model: refitSheets(putView(m, next), view), view: next, notes };
}

export const situaceApplyPreset = defineCommand<{ viewId: Id; preset: SitePresetKey }>({
  name: 'situace.applyPreset',
  label: 'Předvolba výkresu situace',
  description:
    'Nastaví pohled Situace pro výkres: c1 = širší vztahy (topografická mapa, 1:2000), c2 = katastrální situace ' +
    '(katastrální mapa v ostrých čarách, barvy pozemků, 1:500), c3 = koordinační situace (parcely, vrstevnice, odstupy, ' +
    '1:200). Zapne podklady, jejich sílu, měřítko a výřez podle listu; posunutá čísla zůstanou. Nic nestahuje, chybějící ' +
    'podklady vypíše.',
  group: GROUP,
  params: S.object({ viewId: S.id, preset: PRESET }, ['viewId', 'preset']),
  examples: [{ viewId: 'VIEW_ID', preset: 'c2' }],
  run(model, p) {
    const { model: next, notes } = applyPreset(model, siteViewOf(model, p.viewId), p.preset);
    return { model: next, ...(notes.length && { notes }) };
  },
});
