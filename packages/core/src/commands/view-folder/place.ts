// Zápis pohledů do složek Pohledů společný příkazům viewFolder.* a view.setFolder / view.setMany (podle názvu složky).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { addViewFolder, moveToFolder, viewFolderNamed } from '../../view-folder/edit.ts';
import { VIEW_PARTS } from '../../view-folder/folders.ts';
import type { ViewRef } from '../../view-folder/types.ts';
import { markInViews } from '../sheet/views.ts';
import { fail } from '../types.ts';

/** Pohledy do složky; co mezi Pohledy ještě není, se zařadí. */
export function placeInFolder(
  m: Model,
  folderId: Id | null,
  refs: readonly ViewRef[],
  index?: number,
): Model {
  let out = m;
  for (const r of refs) {
    const x = m[VIEW_PARTS[r.kind]][r.id] ?? fail('not-found', `Pohled ${r.id} neexistuje`);
    if (r.kind !== 'view') {
      if (folderId) out = markInViews(out, r.kind, r.id, true);
    } else if ('saved' in x && !x.saved)
      fail('invalid', 'Pracovní okno do složky nepatří – nejdřív ho ulož do Pohledů (organizer.addView)');
  }
  return moveToFolder(out, folderId, refs, index);
}

const viewRef = (id: Id): ViewRef => ({ kind: 'view', id });

/** Uložené pohledy do složky podle názvu; neexistující složka se založí, prázdný název = bez složky. */
export function fileByName(m: Model, viewIds: readonly Id[], folder: string, newId: () => Id): Model {
  const name = folder.trim();
  if (!name) return placeInFolder(m, null, viewIds.map(viewRef));
  const have = viewFolderNamed(m, name);
  const id = have?.id ?? newId();
  const inside = new Set(have?.items.map((r) => r.id));
  const add = viewIds.filter((v) => !inside.has(v)).map(viewRef);
  const base = have ? m : addViewFolder(m, id, name);
  return add.length ? placeInFolder(base, id, add) : m;
}
