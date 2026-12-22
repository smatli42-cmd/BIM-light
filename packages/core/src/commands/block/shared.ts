// Společné části příkazů bloku Editoru 2D (ED2): hledání bloku, volné jméno, zápis, schémata pro AI.
import type { Block2D } from '../../block/types.ts';
import { BLOCK_PURPOSES_READY, BLOCK_UNITS } from '../../block/types.ts';
import type { DraftShape } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const blockOf2D = (m: Model, id: Id): Block2D =>
  m.blocks?.[id] ?? fail('not-found', `Blok 2D ${id} neexistuje (block.list)`);

export const putBlock2D = (m: Model, b: Block2D): Model => ({ ...m, blocks: { ...m.blocks, [b.id]: b } });

/** Volné jméno bloku („Symbol“, „Symbol (2)“…). */
export const freeBlockName = (m: Model, name: string): string =>
  uniqueName(
    Object.values(m.blocks ?? {}).map((b) => b.name),
    name,
  );

export const PURPOSE: JsonSchema = S.enumOf(
  BLOCK_PURPOSES_READY,
  'účel bloku: symbol = symbol do pohledů (další účely přidají etapy Editoru 2D)',
);
export const UNITS: JsonSchema = S.enumOf(
  BLOCK_UNITS,
  'jednotky kresby: paper = mm na papíře (velikost jako text, násobí se měřítkem pohledu), model = mm skutečnosti',
);
export const NAME: JsonSchema = { type: 'string', description: 'název bloku' };

/**
 * Tvar do bloku: popiska nábytku ztratí živou vazbu na kus (`link`) a ponechá poslední text – symbol
 * v knihovně nesmí záviset na prvku modelu (kontrola rozdílu ED2).
 */
export function detachedShape(shape: DraftShape): DraftShape {
  if (shape.kind !== 'label' || !shape.link) return shape;
  const { link: _link, leader: _leader, ...rest } = shape;
  void _link;
  void _leader;
  return rest;
}
