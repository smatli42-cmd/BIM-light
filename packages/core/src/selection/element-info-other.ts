// Obecná karta prvku pro druhy bez vlastní karty (revize 41-2): schodiště, zábradlí, krov, vikýř, skupina,
// kóty, značky, 2D kresba, řez. Údaje bere z registru druhů (kde prvek leží, čemu patří, typ, vrstva) – nový
// druh ji dostane sám. Stejná data vidí AI dotazem `element.info`.
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { itemOf, itemSection, itemStorey, kindName, type ModelItem } from '../rules/items.ts';
import { layerForCategory } from '../view/effective.ts';

export interface OtherInfo {
  readonly kind: 'other';
  readonly id: Id;
  /** Druh z registru (stair, railing, roofFrame, dimension, draft, section…). */
  readonly elementKind: ElementKind;
  /** Název druhu (Schodiště, Zábradlí, Kóta…). */
  readonly name: string;
  /** Podlaží, kterému prvek patří; '' = patří řezu nebo celé budově. */
  readonly storeyName: string;
  /** Řez, kterému anotace patří; '' = nepatří řezu. */
  readonly sectionName: string;
  /** Název typu; '' = druh typ nemá. */
  readonly typeName: string;
  /** Vrstva kategorie, u anotací skupina anotací; '' = bez vrstvy. */
  readonly layerName: string;
  /** Má druh stav (fázi)? Anotace, krov, vikýř a skupina ne – `status` je u nich jen výchozí 'new'. */
  readonly hasStatus: boolean;
}

function layerName(m: Model, it: ModelItem): string {
  const r = rulesFor(it.kind);
  const own = (it.record as { annotationLayerId?: Id }).annotationLayerId;
  if (r.annotation) return m.display.layers[own ?? '']?.name ?? '';
  return (r.category && layerForCategory(m.display, r.category)?.name) || '';
}

function typeName(m: Model, it: ModelItem): string {
  const part = rulesFor(it.kind).typePart;
  const typeId = (it.record as { typeId?: Id }).typeId;
  if (!part || !typeId) return '';
  return (m[part] as Readonly<Record<Id, { name?: string }>>)[typeId]?.name ?? '';
}

/** Karta libovolného prvku z registru; neznámé id = null. */
export function otherInfo(m: Model, id: Id): OtherInfo | null {
  const it = itemOf(m, id);
  if (!it) return null;
  return {
    kind: 'other',
    id,
    elementKind: it.kind,
    name: kindName(it.kind)[0],
    storeyName: m.storeys[itemStorey(m, it) ?? '']?.name ?? '',
    sectionName: m.sections[itemSection(it) ?? '']?.name ?? '',
    typeName: typeName(m, it),
    layerName: layerName(m, it),
    hasStatus: 'status' in it.record,
  };
}

/** Stav (fáze) prvku podle id; druh bez stavu (anotace, skupina) = 'new'. */
export function statusOf(m: Model, id: Id): Status {
  const rec = itemOf(m, id)?.record as { status?: Status } | undefined;
  return rec?.status ?? 'new';
}
