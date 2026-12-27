// Společné věci hromadných příkazů Obsahu (navrh-obsah OB4): seznam vybraných řádků bez opakování.
import type { Id } from '../../ids/index.ts';
import { S, type JsonSchema } from '../schema.ts';

/** Řádek seznamu Projekt nebo Pohledy. */
export interface RowRef<K extends string> {
  readonly kind: K;
  readonly id: Id;
}

export const GROUP = 'Výkresy';

export const refsSchema = (kinds: readonly string[], what: string): JsonSchema => ({
  type: 'array',
  minItems: 1,
  description: what,
  items: S.object({ kind: S.enumOf(kinds, 'druh řádku'), id: S.id }, ['kind', 'id']),
});

/** Každý řádek jednou, v pořadí výběru (pohled na dvou výkresech je v seznamu dvakrát). */
export function unique<R extends RowRef<string>>(refs: readonly R[]): R[] {
  const seen = new Map(refs.map((r) => [`${r.kind}:${r.id}`, r]));
  return [...seen.values()];
}
