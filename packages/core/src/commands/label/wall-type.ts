// Vlastní typ popisky u značek stěn (docs/navrh-editor-popisek.md, P4): leží u značky. Značka sedí u líce stěny
// a posouvá se jen podél ní (wallTag.move), odkazovou čáru nemá.
import type { Id } from '../../ids/index.ts';
import { labelTypesOf } from '../../label/registry.ts';
import type { Model } from '../../model/types.ts';
import type { WallTag } from '../../tag/types.ts';
import { findWall } from '../../wall/queries.ts';
import { fail } from '../types.ts';

/** Značky z výběru: id značek a stěn; ostatní id vynechá, stěnu bez značky odmítne. */
export function selectedWallTags(m: Model, ids: readonly Id[]): WallTag[] {
  return ids.flatMap((id) => {
    const tag = m.wallTags[id];
    if (tag) return [tag];
    if (!findWall(m, id)) return [];
    const own = Object.values(m.wallTags).filter((t) => t.wallId === id);
    return own.length ? own : fail('not-found', `Stěna ${id} značku nemá (přidá ji wallTag.create)`);
  });
}

function withType(t: WallTag, typeId: Id | null): WallTag {
  const { typeId: _old, ...rest } = t;
  return typeId ? { ...rest, typeId } : rest;
}

/** Zkontroluje, že typ existuje a je pro stěny. */
export function wallTypeId(m: Model, typeId: Id): Id {
  const type = labelTypesOf(m.display)[typeId];
  if (!type) return fail('not-found', `Typ popisky ${typeId} neexistuje (labelType.list)`);
  return type.target === 'wall'
    ? typeId
    : fail('invalid', `Typ popisky „${type.name}“ je pro jiný druh prvku`);
}

/** Dá značkám vlastní typ; null = výchozí typ projektu. */
export function setWallTagType(m: Model, tags: readonly WallTag[], typeId: Id | null): Model {
  if (!tags.length) return m;
  const own = typeId && wallTypeId(m, typeId);
  const next = Object.fromEntries(tags.map((t) => [t.id, withType(t, own)]));
  return { ...m, wallTags: { ...m.wallTags, ...next } };
}

/** Značky s vlastním typem `from` dostanou `to`. */
export const retypeWallTags = (m: Model, from: Id, to: Id | null): Model =>
  setWallTagType(
    m,
    Object.values(m.wallTags).filter((t) => t.typeId === from),
    to,
  );
