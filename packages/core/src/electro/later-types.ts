// Typy, které do knihovny přibyly po založení projektu (návrhy 30. 12., A17). Projekt má svou kopii knihovny (základ
// 21), starší soubor je proto nezná: nabídnou se vedle typů projektu a s prvním použitím se do něj zapíšou.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { electroTypeId } from './library-item.ts';
import { electroLibraryTypes } from './library.ts';
import type { ElectroType } from './types.ts';

/** Klíče knihovny přidané po verzi 2; ty zůstanou v nabídce i po smazání. Smazaný starší typ se sám nevrací. */
const LATER: ReadonlySet<Id> = new Set(['switch7'].map(electroTypeId));

/** Knihovna bez novějších typů, jak ji zapisuje převod formátu 36 → 37 (výsledek starého kroku se nesmí změnit). */
export const libraryTypesV2 = (): Record<Id, ElectroType> =>
  Object.fromEntries(Object.entries(electroLibraryTypes()).filter(([id]) => !LATER.has(id)));

/** Novější typy knihovny, které projekt nemá (jen když má jejich skupinu legendy). */
const missing = (m: Model): ElectroType[] =>
  Object.values(electroLibraryTypes()).filter(
    (t) => LATER.has(t.id) && !m.electroTypes[t.id] && m.electroGroups[t.groupId],
  );

/** Typy na výběr: projektu a za nimi novější z knihovny; pořadí podle knihovny drží nový typ u příbuzných. */
export function offeredElectroTypes(m: Model): ElectroType[] {
  const out = Object.values(m.electroTypes);
  const order = Object.keys(electroLibraryTypes());
  for (const t of missing(m)) {
    const before = new Set(order.slice(0, order.indexOf(t.id)));
    out.splice(Math.max(...out.map((x, i) => (before.has(x.id) ? i + 1 : 0)), 0), 0, t);
  }
  return out;
}

/** Model, ve kterém typ `id` je: chybí-li a jde o novější typ knihovny, doplní se na své místo v seznamu. */
export function withElectroType(m: Model, id: Id): Model {
  if (m.electroTypes[id] || !LATER.has(id) || !missing(m).some((t) => t.id === id)) return m;
  const types = offeredElectroTypes(m).filter((t) => t.id === id || m.electroTypes[t.id]);
  return { ...m, electroTypes: Object.fromEntries(types.map((t) => [t.id, t])) };
}
