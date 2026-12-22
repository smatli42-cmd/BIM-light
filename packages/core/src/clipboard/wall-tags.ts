// Značky typu stěn při vložení z jiného projektu (navrh-editor-popisek, P4): vložená stěna si značku nese i s jejím
// typem popisky. Značka se nevybírá, kopie výběru ji proto nepřenese – doplní se podle zkopírovaných stěn.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { WallTag } from '../tag/types.ts';

/** Přidá kopiím stěn (`copies`: stěna → kopie) značky, které měly předlohy z `temp`. */
export function withCopiedWallTags(
  m: Model,
  temp: ReadonlySet<Id>,
  copies: ReadonlyMap<Id, Id>,
  newId: IdGenerator,
): Model {
  const made = Object.values(m.wallTags).flatMap((t): WallTag[] => {
    const wall = temp.has(t.id) ? m.elements[copies.get(t.wallId) ?? ''] : undefined;
    return wall ? [{ ...t, id: newId(), wallId: wall.id, storeyId: wall.storeyId }] : [];
  });
  if (!made.length) return m;
  return { ...m, wallTags: { ...m.wallTags, ...Object.fromEntries(made.map((t) => [t.id, t])) } };
}
