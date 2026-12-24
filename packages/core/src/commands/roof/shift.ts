// Posun a kopie střech v půdorysu (společné pro roof.move a službu přesunu, transform/movers-build.ts).
import { add, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { copiedRoof } from '../../roof/copy.ts';
import type { CommandContext } from '../types.ts';
import { roofOf } from './shared.ts';

export function shiftRoofs(
  model: Model,
  roofIds: readonly Id[],
  vector: Vec2,
  ctx: CommandContext,
  copy = false,
): { model: Model; created: Id[] } {
  const out = roofIds.map((id) => {
    const r = roofOf(model, id);
    return { ...r, id: copy ? ctx.newId() : id, outline: r.outline.map((q) => add(q, vector)) };
  });
  if (!copy) return { model: putElements(model, out), created: [] };
  const map = new Map(roofIds.map((id, i) => [id, out[i]?.id ?? id]));
  const copies = out.map((r) => copiedRoof(model, r, map));
  return { model: putElements(model, copies), created: copies.map((r) => r.id) };
}
