// Výchozí uložení nového kusu bez `mount` a výšky (navrh-jednotny-predmet J2, Rozhodl Code J2 2 a 5; dříve
// výška digestoře podle bodu): model s dílem výřez (dřez, varná deska) leží na horním líci plochy pod sebou;
// vestavná digestoř pod horní skříňkou visí na jejím spodním líci; komínová stojí volně se spodkem 650 mm nad
// pracovní deskou pod středem, jinde ve výšce šablony (1 500 mm). Zásuvka a žlab pod deskou stolu (J3) visí
// pod spodním lícem plochy, na které by stály.
import { builtinOf, typeTemplate } from './template-for.ts';
import { faceFrame, faceUnder, itemCentre } from './face-frame.ts';
import { itemShape } from './frame.ts';
import type { MountSide } from './mount-types.ts';
import type { Item } from './types.ts';
import type { Model } from '../model/types.ts';

/** Odstup spodku digestoře nad pracovní / varnou deskou (mm). */
export const HOOD_CLEARANCE = 650;

const isHood = (m: Model, it: Item) => builtinOf(m.itemTypes?.[it.typeId]?.source) === 'hood';

/** Kus visí pod plochou (zásuvka a žlab pod deskou stolu, šablona `under`, J3). */
export function hangsUnder(m: Model, it: Item): boolean {
  const t = m.itemTypes?.[it.typeId];
  return !!t && !!typeTemplate(m, t).under;
}

/** Líc, na který se nový kus sám uloží (`height` = výška zadaná příkazem); null = stojí volně. */
export function defaultFaceSide(m: Model, it: Item, height: boolean): MountSide | null {
  if (itemShape(m, it)?.cuts?.length) return 'top';
  // Osazení bez dílu výřez (otvor se počítá z tvaru): na desku, je-li pod kusem, jinak stojí volně.
  const t = m.itemTypes?.[it.typeId];
  if (!height && t && typeTemplate(m, t).seating && faceUnder(m, it.storeyId, itemCentre(m, it), 'top'))
    return 'top';
  if (hangsUnder(m, it)) return 'bottom';
  if (height || !isHood(m, it) || it.params['style'] !== 'built-in') return null;
  return faceUnder(m, it.storeyId, itemCentre(m, it), 'bottom') ? 'bottom' : null;
}

/** Výška spodku komínové digestoře nad pracovní deskou pod středem; null = platí výška šablony. */
export function hoodElevation(m: Model, it: Item): number | null {
  if (!isHood(m, it)) return null;
  const h = faceUnder(m, it.storeyId, itemCentre(m, it), 'top');
  const f = h && 'worktop' in h ? faceFrame(m, h, 'top') : null;
  return f ? f.z0 + HOOD_CLEARANCE - (m.storeys[it.storeyId]?.elevation ?? 0) : null;
}
