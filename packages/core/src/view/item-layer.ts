// Vrstva prvku podle registru druhů (revize 63-1): jedno místo pro „na které vrstvě prvek leží“ – kartu prvku
// i rychlé volby vrstev v rozhraní. Vrstvu určuje kategorie druhu, u anotací jejich skupina anotací (základ 28).
// Strom vrstev (navrh-hladiny-kategorie 4.1): `itemSubject` = co o prvku potřebuje pravidlo shody podkategorie.
import type { DraftItem } from '../drafting/types.ts';
import { footingSubject } from '../footing/facts.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingSubject } from '../opening/layer.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf, type ModelItem } from '../rules/items.ts';
import { layerForSubject, type LayerSubject } from '../style/layer-tree.ts';
import type { SectionPurpose } from '../style/types.ts';
import { layerForCategory } from './effective.ts';

const isOpening = (it: ModelItem): it is Extract<ModelItem, { kind: 'opening' | 'slabOpening' }> =>
  it.kind === 'opening' || it.kind === 'slabOpening';

/** Vrstva kategorie prvku, u anotace její skupina anotací; null = druh bez vrstvy (skupina, krov, vikýř). */
export function itemLayerId(m: Model, it: ModelItem): Id | null {
  const r = rulesFor(it.kind);
  if (r.annotation) return (it.record as { annotationLayerId?: Id }).annotationLayerId ?? null;
  const category = isOpening(it) ? openingSubject(m, it.record).category : r.category;
  return (category && layerForCategory(m.display, category)?.id) || null;
}

/** Vrstva prvku podle id; neznámé id = null. */
export function layerIdOf(m: Model, id: Id): Id | null {
  const it = itemOf(m, id);
  return it ? itemLayerId(m, it) : null;
}

/** Značka řezu / pohledu ve stromu: Anotace › Značky řezů › účel. */
export const sectionSubject = (s: {
  kind: 'section' | 'elevation';
  purpose?: SectionPurpose;
}): LayerSubject => ({
  kind: 'section',
  sectionKind: s.kind,
  purpose: s.purpose ?? 'building',
});

/** Položka 2D kresby ve stromu: popiska prvku v Popiskách, volný text v Textech, jinak Kresba 2D. */
export const draftSubject = (d: Pick<DraftItem, 'shape'>): LayerSubject => ({
  kind: 'draft',
  shape: d.shape.kind,
  ...(d.shape.kind === 'label' && d.shape.link && { label: 'furniture' }),
});

/** Co o prvku potřebuje strom vrstev: anotace bez kategorie (nesmí padnout do modelové vrstvy Značky). */
export function itemSubject(m: Model, it: ModelItem): LayerSubject {
  if (isOpening(it)) return openingSubject(m, it.record);
  if (it.kind === 'footing') return footingSubject(m, it.record);
  const r = rulesFor(it.kind);
  if (!r.annotation) return { kind: it.kind, category: r.category };
  if (it.kind === 'section') return sectionSubject(it.record as never);
  if (it.kind === 'draft') return draftSubject(it.record as never);
  return { kind: it.kind };
}

/** Nejužší vrstva stromu prvku (u anotace Anotace › …, ne skupina); null = prvek bez vrstvy. */
export function treeLayerIdOf(m: Model, id: Id): Id | null {
  const it = itemOf(m, id);
  return (it && layerForSubject(m.display, itemSubject(m, it))?.id) || null;
}
