// Druh hrany se zadanými mírami pro předlohy a ostrůvek s LED: stejný z projektu se použije znovu, jinak vznikne nový.
import type { AnyEdgeKind } from '../../ceiling/edge-types.ts';
import type { PresetShape } from '../../ceiling/presets.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { CommandContext } from '../types.ts';
import { edgeTypeCreate } from './edge-type.ts';

/** Druh hrany s mírami předlohy: stejný z projektu, jinak nový; bez měr druh, jaký projekt má. */
export function edgeRef(
  m: Model,
  kind: AnyEdgeKind,
  shape: PresetShape | undefined,
  ctx: CommandContext,
): { model: Model; edge: AnyEdgeKind | Id } {
  if (!shape) return { model: m, edge: kind };
  const { name, profileId, ...rest } = shape;
  const profile = profileId && m.profiles[profileId] ? { profileId } : {};
  const print = (t: object) => JSON.stringify(Object.entries(t).sort(([a], [b]) => a.localeCompare(b)));
  const same = Object.values(m.ceilingEdgeTypes).find(({ id: _i, name: _n, source: _s, ...t }) => {
    const { light, ...own } = t;
    const { light: want, ...asked } = { kind, ...rest, ...profile };
    return print(own) === print(asked) && print(light ?? {}) === print(want ?? {});
  });
  if (same) return { model: m, edge: same.id };
  const r = edgeTypeCreate.run(m, { kind, name, ...rest, ...profile }, ctx);
  return { model: r.model, edge: r.created?.[0] ?? kind };
}
