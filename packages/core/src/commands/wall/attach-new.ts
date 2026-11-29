// Vršek nově kreslených stěn k desce / ke střeše (připomínka uživatele 2026-11-29: volba Vršek v panelu
// nástroje Stěna; Revit Attach Top hned po nakreslení). Připojí se stěny, nad kterými deska / střecha je;
// ostatní si nechají zadanou výšku (bez chyby – kreslí se i mimo střechu).
import type { Id } from '../../ids/index.ts';
import { heightError, type HeightBinding } from '../../model/height.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { slabAboveWall } from '../../wall-height/attach.ts';
import type { Wall } from '../../wall/types.ts';
import { roofAboveWall } from '../../wall-roof/attach.ts';
import { S, type JsonSchema } from '../schema.ts';

export type NewTopAttach = 'slab' | 'roof';

export const ATTACH_TOP_SCHEMA: JsonSchema = S.enumOf(
  ['slab', 'roof'],
  'vršek nových stěn k desce nad nimi (slab) nebo ke střeše nad nimi (roof); kde nic není, zůstane height',
);

function attached(model: Model, w: Wall, kind: NewTopAttach): Wall | null {
  if (kind === 'roof') {
    const roof = roofAboveWall(model, w);
    return roof ? { ...w, roofAttach: { roofId: roof.id, offset: 0 } } : null;
  }
  const slab = slabAboveWall(model, w);
  if (!slab) return null;
  const height: HeightBinding = { ...w.height, top: { kind: 'slab', slabId: slab.id, offset: 0 } };
  return heightError(model, height) ? null : { ...w, height };
}

/** Připojí vršek nových stěn `ids` (jen stěny); bez `kind` model beze změny. */
export function attachNewTops(model: Model, ids: readonly Id[], kind?: NewTopAttach): Model {
  if (!kind) return model;
  const walls = ids
    .map((id) => model.elements[id])
    .filter((e): e is Wall => e?.category === 'wall')
    .map((w) => attached(model, w, kind))
    .filter((w): w is Wall => !!w);
  return walls.length ? putElements(model, walls) : model;
}
