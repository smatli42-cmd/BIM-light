// Popisek prvku jde za prvkem: když pohled prvek nekreslí, nekreslí ani popisek, a po odkrytí se vrátí – stejně jako
// kóta (ref-shown.ts; rozhodl koordinátor 2. 1. 2027). Popisek společný víc prvkům zůstane, dokud je vidět aspoň jeden.
import type { DraftItem, LabelLink } from '../drafting/types.ts';
import { plannedFootings } from '../footing/annotate-labels.ts';
import { footingGroups } from '../footing/groups.ts';
import { isFootingLabel } from '../footing/label-place.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { refShown } from './ref-shown.ts';

const linkOf = (d: DraftItem): LabelLink | undefined => (d.shape.kind === 'label' ? d.shape.link : undefined);

/** Ostatní základy, které popisek popisuje také: skupina stejných základů s jediným popiskem tohoto druhu. */
function sharedWith(m: Model, d: DraftItem, link: LabelLink): readonly Id[] {
  if (!isFootingLabel(d) || d.owner.kind !== 'storey') return [];
  const list = plannedFootings(m, d.owner.storeyId);
  const ids = footingGroups(m, list)
    .map((g) => g.map((s) => s.footing.id))
    .find((g) => g.includes(link.elementId));
  const other = Object.values(m.drafts).some((x) => {
    const l = linkOf(x);
    return x.id !== d.id && l?.spot === link.spot && !!ids?.includes(l?.elementId ?? '');
  });
  return ids && !other ? ids : [];
}

/** Kreslí pohled prvek, ke kterému popisek patří? Text a popiska bez vazby = ano. */
export function labelShown(m: Model, view: Parameters<typeof refShown>[1], d: DraftItem): boolean {
  const link = linkOf(d);
  if (!link || refShown(m, view, link.elementId)) return true;
  return sharedWith(m, d, link).some((id) => refShown(m, view, id));
}
