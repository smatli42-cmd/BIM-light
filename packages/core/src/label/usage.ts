// Kde všude se typ popisky používá (maketa editoru popisek 3/4): počet popisek celkem a po výkresech. Popisky
// nábytku jsou položky 2D kresby, značky stěn samostatné anotace, popisky oken a dveří patří otvoru a kreslí se, jen když je styl zapíná.
import type { DraftItem, DraftOwner } from '../drafting/types.ts';
import { draftOwnerId } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { openingLayerState } from '../opening/layer.ts';
import type { Opening } from '../opening/types.ts';
import { sectionLabelRefs, sectionTagShown } from '../section-label/refs.ts';
import { itemVisibleInView } from '../style/items/view-items.ts';
import { fillKind } from '../window/tags.ts';
import { SECTION_SPOT_ITEM } from '../section-label/types.ts';
import { labelTypeFor } from './registry.ts';
import { LABEL_SPOTS, spotTarget, type LabelSpot, type LabelTarget, type OpeningSpot } from './types.ts';

export interface LabelPlace {
  readonly id: Id;
  /** „1.NP – půdorys“, název řezu nebo pohledu. */
  readonly name: string;
  readonly count: number;
}
/** Popiska okna nebo dveří: otvor a místo u něj. */
export interface OpeningLabelRef {
  readonly openingId: Id;
  readonly spot: OpeningSpot;
}
export interface LabelUsage {
  /** Popisky na výkresech celkem (bez vypnutých). */
  readonly count: number;
  /** Popisky, které teď žádný výkres nekreslí (vypnutá položka nebo vrstva). */
  readonly hidden: number;
  /** Popisky nábytku (položky 2D kresby). */
  readonly labelIds: readonly Id[];
  readonly openings: readonly OpeningLabelRef[];
  /** Značky stěn. */
  readonly wallTagIds: readonly Id[];
  /** Popisky oken, dveří a stěn, které kreslí řezy a pohledy. */
  readonly inSections: number;
  readonly places: readonly LabelPlace[];
}

/** Popiska 2D kresby navázaná na prvek a její druh (nábytek, základ; okna a dveře mají popisku generovanou). */
export const labelTargetOf = (d: DraftItem): LabelTarget | null =>
  d.shape.kind === 'label' && d.shape.link ? spotTarget(d.shape.link.spot ?? 'furniture') : null;

const planName = (m: Model, storeyId: Id) => `${m.storeys[storeyId]?.name ?? ''} – půdorys`;

function placeName(m: Model, o: DraftOwner): string {
  if (o.kind === 'storey') return planName(m, o.storeyId);
  if (o.kind === 'section') return m.sections[o.sectionId]?.name ?? '';
  return o.kind === 'sheet' ? (m.sheets[o.sheetId]?.name ?? '') : '';
}

/** Místa popisek otvoru: okno jedno, dveře dvě, prázdný otvor žádné. */
export function openingSpots(m: Model, o: Opening): readonly OpeningSpot[] {
  const kind = fillKind(m, o);
  return kind && o.kind === 'through' ? (LABEL_SPOTS[kind] as readonly OpeningSpot[]) : [];
}

/** Kreslí popisku otvoru některý půdorys jeho podlaží? (styl, místní úprava pohledu, vrstva Okna / Dveře) */
export function openingLabelShown(m: Model, o: Opening, spot: OpeningSpot): boolean {
  if (o.variant.kind !== 'main') return false;
  return Object.values(m.views).some(
    (v) =>
      v.storeyId === o.storeyId &&
      itemVisibleInView(m.display, v, spot) &&
      openingLayerState(m, v, o).visible,
  );
}

interface Tally {
  hidden: number;
  labelIds: Id[];
  openings: OpeningLabelRef[];
  wallTagIds: Id[];
  inSections: number;
  places: Map<Id, LabelPlace>;
}

class Counter {
  readonly byType = new Map<Id, Tally>();

  constructor(private readonly m: Model) {}

  of(spot: LabelSpot, own: Id | undefined): Tally {
    const { id } = labelTypeFor(this.m.display, spot, own).type;
    const have = this.byType.get(id);
    if (have) return have;
    const next: Tally = {
      ...{ hidden: 0, labelIds: [], openings: [], wallTagIds: [], inSections: 0 },
      places: new Map(),
    };
    this.byType.set(id, next);
    return next;
  }

  put(t: Tally, id: Id, name: string) {
    t.places.set(id, { id, name, count: (t.places.get(id)?.count ?? 0) + 1 });
  }

  drafts() {
    for (const d of Object.values(this.m.drafts)) {
      if (!labelTargetOf(d) || d.shape.kind !== 'label') continue;
      const t = this.of(d.shape.link?.spot ?? 'furniture', d.shape.link?.typeId);
      t.labelIds.push(d.id);
      const footing = labelTargetOf(d) === 'footing';
      const section = d.owner.kind === 'section' ? this.m.sections[d.owner.sectionId] : undefined;
      if (section && !footing && !sectionTagShown(this.m, section, d.id)) {
        t.hidden++;
        continue;
      }
      this.put(t, draftOwnerId(d.owner), placeName(this.m, d.owner) + (footing ? ' základů' : ''));
    }
  }

  wallTags() {
    for (const w of Object.values(this.m.wallTags)) {
      const t = this.of('wall', w.typeId);
      t.wallTagIds.push(w.id);
      this.put(t, w.storeyId, planName(this.m, w.storeyId));
    }
  }

  /** Popisky, které v řezech a pohledech kreslí prvek sám; řez bez zapnuté položky se nepočítá. */
  sections() {
    const own = new Map(
      Object.values(this.m.wallTags).flatMap((t) => (t.typeId ? [[t.wallId, t.typeId]] : [])),
    );
    for (const s of Object.values(this.m.sections)) {
      if (!Object.values(SECTION_SPOT_ITEM).some((key) => itemVisibleInView(this.m.display, s, key)))
        continue;
      for (const { elementId, spot } of sectionLabelRefs(this.m, s)) {
        const typeId =
          spot === 'wall' ? own.get(elementId) : this.m.openings[elementId]?.fill?.labelTypes?.[spot];
        const t = this.of(spot, typeId);
        t.inSections++;
        this.put(t, s.id, s.name);
      }
    }
  }

  openings() {
    // Stejné pro všechna okna (dveře) podlaží, zjistí se jednou.
    const shown = new Map<string, boolean>();
    for (const o of Object.values(this.m.openings))
      for (const spot of openingSpots(this.m, o)) {
        const key = `${o.storeyId}|${spot}|${o.variant.kind}`;
        const show = shown.get(key) ?? openingLabelShown(this.m, o, spot);
        shown.set(key, show);
        const t = this.of(spot, o.fill?.labelTypes?.[spot]);
        t.openings.push({ openingId: o.id, spot });
        if (show) this.put(t, o.storeyId, planName(this.m, o.storeyId));
        else t.hidden++;
      }
  }
}

const allUsage = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, LabelUsage> => {
    const c = new Counter(m);
    c.drafts();
    c.wallTags();
    c.openings();
    c.sections();
    const byCount = (a: LabelPlace, b: LabelPlace) => b.count - a.count || a.name.localeCompare(b.name, 'cs');
    return new Map(
      [...c.byType].map(([id, t]) => {
        const count = t.labelIds.length + t.wallTagIds.length + t.openings.length + t.inSections - t.hidden;
        return [id, { ...t, count, places: [...t.places.values()].sort(byCount) }];
      }),
    );
  },
);

const UNUSED: LabelUsage = {
  ...{ count: 0, hidden: 0, labelIds: [], openings: [], wallTagIds: [], inSections: 0 },
  places: [],
};
export const labelTypeUsage = (m: Model, typeId: Id): LabelUsage => allUsage(m).get(typeId) ?? UNUSED;
