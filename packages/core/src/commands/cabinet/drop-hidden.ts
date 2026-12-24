// Kopie a vložení skříně celé nad střechu (nález R1224-2): stejná kontrola a hláška jako u založení. Skříň,
// která by nebyla vidět, se vynechá a ostatní prvky vzniknou; nezbylo-li nic, příkaz se odmítne.
import { isAboveRoof } from '../../cabinet/above-roof.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import type { CopyMaps } from '../../transform/types.ts';
import { followAll } from '../follow.ts';
import { fail, type CommandContext } from '../types.ts';
import { aboveRoofMessage } from './put-new.ts';

interface Copied {
  readonly model: Model;
  readonly created: readonly Id[];
  readonly maps: CopyMaps;
}

/** Kopie bez nových skříní celých nad střechou (`before` = model před kopií); `notes` říká, co chybí. */
export function dropAboveRoof(before: Model, r: Copied, ctx: CommandContext) {
  const hidden = Object.values(r.model.cabinets).filter(
    (c) => !before.cabinets[c.id] && isAboveRoof(r.model, c),
  );
  const created = r.created as Id[];
  if (!hidden.length) return { model: r.model, created, maps: r.maps, notes: [] as string[] };
  const gone = new Set(hidden.map((c) => c.id));
  const rest = created.filter((id) => !gone.has(id));
  if (!rest.length) fail('invalid', aboveRoofMessage(hidden[0]?.name ?? ''));
  const notes = hidden.map((c) => `${aboveRoofMessage(c.name)}. Nevznikla, ostatní prvky ano.`);
  const without = { ...r.model, cabinets: omitIds(r.model.cabinets, [...gone]) };
  const model = followAll(r.model, without, ctx, notes);
  const maps = r.maps.map((m) => new Map([...m].filter(([, to]) => !gone.has(to))));
  return { model, created: rest, maps, notes };
}
