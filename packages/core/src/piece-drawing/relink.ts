// Kusy nahrazené jinými (nová verze atypu z knihovny, přenos mezi instancemi skupiny, výkres předaný stejnému kusu):
// výkres, jeho díly, kóty a popisky přejdou na protějšky. Dílec, který protějšek nemá, kótu smaže jako u smazání.
import { relinkLabels } from '../furniture/label.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pieceSections } from './names.ts';

type Ref = Readonly<Record<string, unknown>>;
type Pairs = ReadonlyMap<Id, Id>;

/** Odkaz s nahrazeným kusem; beze změny vrací tentýž objekt. */
function relinked<T extends object>(ref: T, map: Pairs): T {
  const r = ref as Ref;
  for (const key of ['elementId', 'cabinetId'] as const) {
    const to = map.get(String(r[key] ?? ''));
    if (to) return { ...ref, [key]: to };
  }
  return ref;
}

const mapped = <T extends object>(rec: Readonly<Record<Id, T>>, f: (x: T) => T): Record<Id, T> =>
  Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, f(x)]));

/** Kóty `m`, u kterých `own` platí, s kusy podle `map`. */
function withDims(m: Model, map: Pairs, own: (sectionId: Id) => boolean): Model {
  return {
    ...m,
    sectionDims: mapped(m.sectionDims, (d) => {
      if (!own(d.sectionId)) return d;
      const [a, b] = [relinked(d.a, map), relinked(d.b, map)];
      return a === d.a && b === d.b ? d : { ...d, a, b };
    }),
    levelDims: mapped(m.levelDims, (d) => {
      const ref = own(d.sectionId) ? relinked(d.ref, map) : d.ref;
      return ref === d.ref ? d : { ...d, ref };
    }),
  };
}

export function relinkPieceDrawings(m: Model, map: Pairs): Model {
  const to = (id: Id) => map.get(id) || id;
  const pieceDrawings = mapped(m.pieceDrawings ?? {}, (d) =>
    to(d.targetId) !== d.targetId || d.parts?.some((p) => to(p.id) !== p.id)
      ? {
          ...d,
          targetId: to(d.targetId),
          ...(d.parts && { parts: d.parts.map((p) => ({ ...p, id: to(p.id) })) }),
        }
      : d,
  );
  return { ...withDims(m, map, () => true), pieceDrawings };
}

/** Přenos nahradil kusy a kóty k nim smazal: v pohledech výkresů kusů se z `prev` vrátí a přejdou na nové kusy. */
export function restorePieceDims(prev: Model, m: Model, map: Pairs): Model {
  const own = new Set(Object.values(prev.sections).flatMap((s) => (s.piece ? [s.id] : [])));
  if (!own.size) return m;
  const back = <T extends { readonly sectionId: Id }>(
    was: Readonly<Record<Id, T>>,
    now: Readonly<Record<Id, T>>,
  ) => ({
    ...Object.fromEntries(Object.entries(was).filter(([, d]) => own.has(d.sectionId))),
    ...now,
  });
  const sectionDims = back(prev.sectionDims, m.sectionDims);
  const levelDims = back(prev.levelDims, m.levelDims);
  return relinkPieceDrawings({ ...m, sectionDims, levelDims }, map);
}

/** Výkres `drawingId` přešel na stejný kus: s ním kóty a popisky jeho pohledů. */
export function handAnnotations(m: Model, drawingId: Id, map: Pairs): Model {
  const own = new Set(pieceSections(m, drawingId).map((s) => s.id));
  const labels = Object.values(m.drafts).filter(
    (d) => d.owner.kind === 'section' && own.has(d.owner.sectionId),
  );
  const drafts = Object.fromEntries(relinkLabels(labels, map).map((d) => [d.id, d]));
  return { ...withDims(m, map, (id) => own.has(id)), drafts: { ...m.drafts, ...drafts } };
}
