// Dotaz na složky Pohledů (navrh-obsah OB3): složky v pořadí s pohledy všech druhů a pohledy bez složky.
import type { Model } from '../model/types.ts';
import { S } from '../commands/schema.ts';
import { organizerViews } from '../sheet/views.ts';
import { orderedViewFolders, viewFolderOf, viewRefKey, viewSortOf } from '../view-folder/folders.ts';
import type { ViewRef } from '../view-folder/types.ts';
import { defineQuery } from './types.ts';

function rows(m: Model) {
  const all = organizerViews(m).map((v) => {
    const ref = { kind: v.kind, id: v.id } as ViewRef;
    return { ref, row: { ...ref, sort: viewSortOf(m, ref), name: v.name, scale: v.scaleLabel } };
  });
  return { all, byKey: new Map(all.map((x) => [viewRefKey(x.ref), x.row])) };
}

export const viewFolderList = defineQuery<Record<string, never>, unknown>({
  name: 'viewFolder.list',
  label: 'Složky pohledů',
  description:
    'Složky v Obsah › Pohledy v pořadí (id, název; i prázdné) a v nich pohledy v pořadí: druh a id, sort = plan / ' +
    'section / elevation / piece (kus nábytku) / room (obklad) / 3d / site, název, měřítko. unfiled = pohledy bez ' +
    'složky. Zápis: viewFolder.create, viewFolder.update, viewFolder.place, viewFolder.delete.',
  group: 'Zobrazení',
  params: S.object({}, []),
  run(m) {
    const { all, byKey } = rows(m);
    return {
      folders: orderedViewFolders(m).map((f) => ({
        ...{ id: f.id, name: f.name },
        views: f.items.flatMap((r) => byKey.get(viewRefKey(r)) ?? []),
      })),
      unfiled: all.filter((x) => !viewFolderOf(m, x.ref)).map((x) => x.row),
    };
  },
});
