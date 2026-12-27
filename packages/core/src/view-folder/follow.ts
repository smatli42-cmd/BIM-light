// Složky Pohledů jdou za pohledy (navrh-obsah OB3): smazaný nebo z Pohledů odebraný pohled ze složky zmizí, nově
// zařazený řez, fasáda, pohled kusu, výkres místnosti a 3D jde k pohledům téhož druhu – ať už ho zařadil který příkaz.
// Uložený půdorys a situace zůstávají bez složky, dokud je do ní uživatel nedá.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { addViewFolder, keepInFolders, moveToFolder, viewFolderNamed } from './edit.ts';
import {
  orderedViewFolders,
  pieceOfView,
  VIEW_PARTS,
  viewFolderOf,
  viewRefKey,
  viewsInList,
  viewSortOf,
  type ViewSort,
} from './folders.ts';
import type { ViewRef } from './types.ts';

/** Složka pro první pohled svého druhu (názvy ze schválené makety). */
const HOME: Partial<Record<ViewSort, string>> = {
  section: 'Řezy',
  elevation: 'Pohledy',
  piece: 'Nábytek',
  room: 'Obklady',
  '3d': '3D',
};

const PARTS = [...Object.values(VIEW_PARTS), 'viewFolders'] as const;

export function followViewFolders(b: Model, m: Model, newId: () => Id, unfiled: readonly Id[] = []): Model {
  if (PARTS.every((p) => b[p] === m[p])) return m;
  const list = viewsInList(m);
  const keys = new Set(list.map(viewRefKey));
  const before = new Set(viewsInList(b).map(viewRefKey));
  const kept = keepInFolders(m, (key) => keys.has(key));
  const fresh = list.filter(
    (r) =>
      !before.has(viewRefKey(r)) &&
      !unfiled.includes(r.id) &&
      HOME[viewSortOf(m, r)] &&
      !viewFolderOf(kept, r),
  );
  const old = list.filter((r) => before.has(viewRefKey(r)));
  return fresh.reduce((out, r) => file(out, r, old, newId), kept);
}

/** K pohledům téhož kusu, jinak do složky, kde je nejvíc pohledů téhož druhu; první svého druhu do nové složky. */
function file(m: Model, r: ViewRef, old: readonly ViewRef[], newId: () => Id): Model {
  const sort = viewSortOf(m, r);
  const piece = pieceOfView(m, r);
  const like = orderedViewFolders(m)
    .map((f) => ({ f, n: f.items.filter((x) => viewSortOf(m, x) === sort).length }))
    .sort((a, b) => b.n - a.n)[0];
  const same = piece && orderedViewFolders(m).find((f) => f.items.some((x) => pieceOfView(m, x) === piece));
  if (same) {
    const last = same.items.filter((x) => pieceOfView(m, x) === piece).at(-1);
    return moveToFolder(m, same.id, [r], last && same.items.indexOf(last) + 1);
  }
  // Ostatní pohledy téhož kusu uživatel nechal bez složky.
  if (piece && old.some((x) => pieceOfView(m, x) === piece)) return m;
  if (like?.n) return moveToFolder(m, like.f.id, [r]);
  // Uživatel nechává tento druh bez složky.
  if (old.some((x) => viewSortOf(m, x) === sort && !viewFolderOf(m, x))) return m;
  const name = HOME[sort] ?? '';
  const have = viewFolderNamed(m, name);
  if (have) return moveToFolder(m, have.id, [r]);
  const id = newId();
  return moveToFolder(addViewFolder(m, id, name), id, [r]);
}
