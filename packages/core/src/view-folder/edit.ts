// Změny složek Pohledů bez příkazu (navrh-obsah OB3): vložit pohledy na místo ve složce, vyjmout je, založit složku.
// Model se vrací tentýž, když se nic nezmění.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { uniqueName } from '../model/unique-name.ts';
import { orderedViewFolders, viewFolderOf, viewRefKey, viewsInList } from './folders.ts';
import type { ViewFolder, ViewRef } from './types.ts';

export const putViewFolder = (m: Model, f: ViewFolder): Model => ({
  ...m,
  viewFolders: { ...m.viewFolders, [f.id]: f },
});

/** Nechá ve složkách jen pohledy, pro které platí `keep`. */
export function keepInFolders(m: Model, keep: (key: string) => boolean): Model {
  let out = m;
  for (const f of Object.values(m.viewFolders)) {
    const items = f.items.filter((r) => keep(viewRefKey(r)));
    if (items.length !== f.items.length) out = putViewFolder(out, { ...f, items });
  }
  return out;
}

/** Přesune pohledy do složky (null = bez složky) na místo `index` mezi ostatní; bez něj na konec. */
export function moveToFolder(m: Model, folderId: Id | null, refs: readonly ViewRef[], index?: number): Model {
  const moved = new Map(refs.map((r) => [viewRefKey(r), { kind: r.kind, id: r.id }]));
  const out = keepInFolders(m, (key) => !moved.has(key));
  const f = folderId ? out.viewFolders[folderId] : undefined;
  if (!f) return out;
  const at = Math.max(0, Math.min(index ?? f.items.length, f.items.length));
  const items = [...f.items.slice(0, at), ...moved.values(), ...f.items.slice(at)];
  return putViewFolder(out, { ...f, items });
}

/**
 * Kopie pohledu hned pod původní. Je-li původní v Pohledech bez složky, zůstane bez ní i kopie (`unfiled` ve
 * výsledku příkazu, jinak by ji followViewFolders zařadil jako nový pohled).
 */
export function fileBeside(m: Model, source: ViewRef, copy: Id): { model: Model; unfiled?: Id[] } {
  const f = viewFolderOf(m, source);
  if (f) {
    const at = f.items.findIndex((r) => r.id === source.id) + 1;
    return { model: moveToFolder(m, f.id, [{ kind: source.kind, id: copy }], at) };
  }
  const listed = viewsInList(m).some((r) => r.id === source.id);
  return { model: m, ...(listed && { unfiled: [copy] }) };
}

/** Nová složka na konci seznamu. */
export function addViewFolder(m: Model, id: Id, name: string): Model {
  const order = orderedViewFolders(m).reduce((max, f) => Math.max(max, f.order), -1) + 1;
  return putViewFolder(m, { id, name, order, items: [] });
}

export const viewFolderNamed = (m: Model, name: string): ViewFolder | undefined =>
  orderedViewFolders(m).find((f) => f.name === name);

/** „Nová složka“, když už je, „Nová složka 2“ (navrh-obsah, maketa). */
export const freeViewFolderName = (m: Model): string =>
  uniqueName(
    Object.values(m.viewFolders).map((f) => f.name),
    'Nová složka',
    (i) => `Nová složka ${i}`,
  );
