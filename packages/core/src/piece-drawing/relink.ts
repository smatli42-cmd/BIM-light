// Nová verze atypu z knihovny nahradí kusy sestavy novými: díly výkresu části a kóty v pohledech přejdou na jejich
// protějšky (co knihovna neví, aktualizace nemaže). Dílec, který nová verze nemá, kótu smaže jako u smazání.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

type Ref = Readonly<Record<string, unknown>>;

/** Odkaz s nahrazeným kusem; beze změny vrací tentýž objekt. */
function relinked<T extends object>(ref: T, map: ReadonlyMap<Id, Id>): T {
  const r = ref as Ref;
  for (const key of ['elementId', 'cabinetId'] as const) {
    const to = map.get(String(r[key] ?? ''));
    if (to) return { ...ref, [key]: to };
  }
  return ref;
}

const mapped = <T extends object>(rec: Readonly<Record<Id, T>>, f: (x: T) => T): Record<Id, T> =>
  Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, f(x)]));

export function relinkPieceDrawings(m: Model, map: ReadonlyMap<Id, Id>): Model {
  return {
    ...m,
    pieceDrawings: mapped(m.pieceDrawings, (d) =>
      d.parts?.some((p) => map.get(p.id))
        ? { ...d, parts: d.parts.map((p) => ({ ...p, id: map.get(p.id) || p.id })) }
        : d,
    ),
    sectionDims: mapped(m.sectionDims, (d) => {
      const [a, b] = [relinked(d.a, map), relinked(d.b, map)];
      return a === d.a && b === d.b ? d : { ...d, a, b };
    }),
    levelDims: mapped(m.levelDims, (d) => {
      const ref = relinked(d.ref, map);
      return ref === d.ref ? d : { ...d, ref };
    }),
  };
}
