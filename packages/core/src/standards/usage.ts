// Koho se dotkne přepsání definice (návrh šablon a pohledů 5.1, značka ⚠ v dialogu): prvky, které přepsaný typ,
// skladbu nebo materiál používají (i přes jiné definice – materiál → skladba → typ → stěna), a pohledy stylu.
// Odkazy se nehledají ručním výčtem polí: odkaz je id definice kdekoli v záznamu (stejně jako ve schránce).
import { recordsOf } from '../clipboard/definitions.ts';
import { stringsIn } from '../clipboard/remap.ts';
import { definitionDrafts } from '../drafting/definition-draft.ts';
import type { Id } from '../ids/index.ts';
import { labelTypeUsage } from '../label/usage.ts';
import type { Model } from '../model/types.ts';
import { allItems } from '../rules/items.ts';
import { styleUserCount, styleUsers } from '../style/sets.ts';
import { STANDARDS_PARTS } from './parts.ts';

const LIBRARY_SLOTS = STANDARDS_PARTS.filter(
  (p) => p.slot && p.group !== 'display' && p.group !== 'views',
).map((p) => p.slot as string);

export interface Usage {
  readonly elements: number;
  /** Které prvky to jsou (pořadí v modelu) – součet přes víc definic počítá každý jen jednou. */
  readonly users?: readonly number[];
  readonly views: number;
  /** Výkresy s tímto razítkem nebo v této složce výkresů. */
  readonly sheets?: number;
}

/** Definice knihoven (materiály, skladby, typy…), které odkazují na `id` – i přes jiné definice. */
function dependents(refs: ReadonlyMap<Id, readonly Id[]>, id: Id): Set<Id> {
  const out = new Set<Id>([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const [def, list] of refs) {
      if (out.has(def) || !list.some((r) => out.has(r))) continue;
      out.add(def);
      grew = true;
    }
  }
  return out;
}

/** Počet prvků a pohledů, které používají definice projektu `ids` (část modelu → id). */
export function usageCounts(m: Model, ids: ReadonlyMap<Id, string>): Map<Id, Usage> {
  const out = new Map<Id, Usage>();
  const library = [...ids].filter(([, slot]) => LIBRARY_SLOTS.includes(slot)).map(([id]) => id);
  const defIds = new Set(LIBRARY_SLOTS.flatMap((slot) => Object.keys(recordsOf(m, slot))));
  const refs = new Map<Id, Id[]>();
  const itemRefs: Id[][] = [];
  if (library.length) {
    const own = (rec: unknown, self?: Id) => [...stringsIn(rec)].filter((s) => s !== self && defIds.has(s));
    for (const slot of LIBRARY_SLOTS)
      for (const rec of Object.values(recordsOf(m, slot))) refs.set(rec.id, own(rec, rec.id));
    // Kresba značek a razítek není prvek projektu, patří ke své definici.
    const drawings = definitionDrafts(m);
    for (const it of allItems(m)) if (!drawings[it.id]) itemRefs.push(own(it.record));
  }
  for (const [id, slot] of ids) {
    if (slot === 'display.styles') {
      out.set(id, { elements: 0, views: styleUserCount(styleUsers(m, id)) });
    } else if (slot === 'display.labelTypes') {
      out.set(id, { elements: 0, views: labelTypeUsage(m, id).places.length });
    } else if (slot === 'titleBlocks' || slot === 'sheetFolders') {
      const sheets = Object.values(m.sheets).filter((s) => s.titleBlockId === id || s.folderId === id).length;
      out.set(id, { elements: 0, views: 0, sheets });
    } else if (LIBRARY_SLOTS.includes(slot)) {
      const reach = dependents(refs, id);
      const users = itemRefs.flatMap((r, i) => (r.some((x) => reach.has(x)) ? [i] : []));
      out.set(id, { elements: users.length, views: 0, users });
    }
  }
  return out;
}
