// Obecná karta prvku pro druhy bez vlastní karty (revize 41-2): schodiště, zábradlí, krov, vikýř, skupina,
// kóty, značky, 2D kresba, řez. Údaje bere z registru druhů (kde prvek leží, čemu patří, typ, vrstva) – nový
// druh ji dostane sám. Stejná data vidí AI dotazem `element.info`.
import { boxMeasure } from '../beam-box/quantities.ts';
import { solvedBox } from '../beam-box/solve.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { itemOf, itemSection, itemStorey, kindName, type ModelItem } from '../rules/items.ts';
import { itemLayerId } from '../view/item-layer.ts';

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
  /** Vlastní jméno kusu („A01 Pracovní stůl“); jen druhy, které ho mají (nábytek, řez). */
  readonly ownName?: string;
  /** Rozměry kaslíku na trám (mm): šířka, dno nad podlahou podlaží, délka. */
  readonly box?: { readonly width: number; readonly bottom: number; readonly length: number };
  /** Má druh stav (fázi)? Anotace, krov, vikýř a skupina ne – `status` je u nich jen výchozí 'new'. */
  readonly hasStatus: boolean;
}

const layerName = (m: Model, it: ModelItem): string => m.display.layers[itemLayerId(m, it) ?? '']?.name ?? '';

function typeName(m: Model, it: ModelItem): string {
  const part = rulesFor(it.kind).typePart;
  const typeId = (it.record as { typeId?: Id }).typeId;
  if (!part || !typeId) return '';
  return (m[part] as Readonly<Record<Id, { name?: string }>>)[typeId]?.name ?? '';
}

/** Označení a název nábytku, název řezu: druh sám („Skříň“, „Řez“) neřekne, o který kus jde. */
function ownName(m: Model, id: Id): string {
  const c = m.cabinets[id];
  return c ? [c.mark, c.name].filter(Boolean).join(' ') : (m.sections[id]?.name ?? '');
}

function boxSize(m: Model, id: Id): OtherInfo['box'] {
  const b = m.beamBoxes[id] && solvedBox(m, id);
  if (!b) return undefined;
  const bottom = b.bottom - (m.storeys[b.box.storeyId]?.elevation ?? 0);
  return { width: b.width, bottom, length: boxMeasure(b).length };
}

/** Karta libovolného prvku z registru; neznámé id = null. */
export function otherInfo(m: Model, id: Id): OtherInfo | null {
  const it = itemOf(m, id);
  if (!it) return null;
  const own = ownName(m, id);
  const box = boxSize(m, id);
  return {
    kind: 'other',
    id,
    ...(own && { ownName: own }),
    ...(box && { box }),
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
