// Kde všude se typ popisky používá (maketa editoru popisek 3/4): počet popisek celkem a po výkresech.
import type { DraftItem, DraftOwner } from '../drafting/types.ts';
import { draftOwnerId } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { labelTypeFor } from './registry.ts';
import type { LabelTarget } from './types.ts';

export interface LabelPlace {
  readonly id: Id;
  /** „1.NP – půdorys“, název řezu nebo pohledu. */
  readonly name: string;
  readonly count: number;
}
export interface LabelUsage {
  readonly labelIds: readonly Id[];
  readonly places: readonly LabelPlace[];
}

/** Popiska navázaná na prvek a její druh (zatím jen nábytek). */
export const labelTargetOf = (d: DraftItem): LabelTarget | null =>
  d.shape.kind === 'label' && d.shape.link ? 'furniture' : null;

function placeName(m: Model, o: DraftOwner): string {
  if (o.kind === 'storey') return `${m.storeys[o.storeyId]?.name ?? ''} – půdorys`;
  if (o.kind === 'section') return m.sections[o.sectionId]?.name ?? '';
  return o.kind === 'sheet' ? (m.sheets[o.sheetId]?.name ?? '') : '';
}

const allUsage = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, LabelUsage> => {
    const out = new Map<Id, { labelIds: Id[]; places: Map<Id, LabelPlace> }>();
    for (const d of Object.values(m.drafts)) {
      const target = labelTargetOf(d);
      if (!target || d.shape.kind !== 'label') continue;
      const typeId = labelTypeFor(m.display, target, d.shape.link?.typeId).type.id;
      const u = out.get(typeId) ?? { labelIds: [], places: new Map<Id, LabelPlace>() };
      out.set(typeId, u);
      u.labelIds.push(d.id);
      const id = draftOwnerId(d.owner);
      const count = (u.places.get(id)?.count ?? 0) + 1;
      u.places.set(id, { id, name: placeName(m, d.owner), count });
    }
    const byCount = (a: LabelPlace, b: LabelPlace) => b.count - a.count || a.name.localeCompare(b.name, 'cs');
    return new Map(
      [...out].map(([id, u]) => [id, { labelIds: u.labelIds, places: [...u.places.values()].sort(byCount) }]),
    );
  },
);

const UNUSED: LabelUsage = { labelIds: [], places: [] };
export const labelTypeUsage = (m: Model, typeId: Id): LabelUsage => allUsage(m).get(typeId) ?? UNUSED;
