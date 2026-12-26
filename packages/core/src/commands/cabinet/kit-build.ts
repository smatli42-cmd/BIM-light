// Stavba lavice a recepčního pultu (menu nábytku E4): z mír uživatele (výška sedu, opěrák, pracovní výška…) korpus,
// dílce navíc (cabinet/kit.ts) a čalounění. Stejně staví šablona, vložení jedním příkazem i pozdější úprava.
import { KIT_BACK, KIT_SEAT, kitBoard, kitOf, type KitSpec } from '../../cabinet/kit.ts';
import { cabinetSlidingProblem } from '../../cabinet/sliding-check.ts';
import { rebuildCabinet, spacesProblem } from '../../cabinet/spaces.ts';
import { BENCH_BACK_FOAM, BENCH_FOAM } from '../../cabinet/templates-kits.ts';
import type { Cabinet, CorpusParams, SpaceNode } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail, type CommandContext } from '../types.ts';
import { cabinetAddFitting } from './fittings.ts';
import { checkCorpus, cabinetOf, putCabinet, withRoleMaterial } from './shared.ts';

/** Výchozí vzor sedáku a opěráku (maketa-menu-nabytku 6: svislé kanály). */
export const BENCH_PATTERN = 'upholstery-channels-v';

/** Skříň s korpusem, přihrádkami a dílci navíc podle `spec` (null = běžná skříň). */
export function builtKit(c: Cabinet, corpus: CorpusParams, spaces: SpaceNode, spec: KitSpec | null): Cabinet {
  checkCorpus(corpus, c.roles);
  const why = spacesProblem(corpus, spaces, c.roles) ?? cabinetSlidingProblem({ ...c, corpus });
  if (why) fail('invalid', why);
  return rebuildCabinet(c, corpus, spaces, c.roles, spec);
}

/** Materiál obkladu a desky z knihovny pro dílce navíc. */
export function kitMaterials(model: Model, c: Cabinet, spec: KitSpec | null, ctx: CommandContext) {
  let got = { model, cabinet: c };
  for (const role of spec?.kind === 'counter' ? (['panel', 'tableTop'] as const) : (['panel'] as const))
    if (spec) got = withRoleMaterial(got.model, got.cabinet, role, ctx.newId);
  return got;
}

function upholster(
  model: Model,
  id: Id,
  gen: string,
  more: object,
  pattern: string,
  ctx: CommandContext,
): Model {
  const c = cabinetOf(model, id);
  const b = kitBoard(c, gen);
  if (!b || c.fittings?.some((f) => f.kind === 'upholstery' && f.host === b.id)) return model;
  const p = { cabinetId: id, kind: 'upholstery' as const, host: b.id, part: { template: pattern }, ...more };
  return cabinetAddFitting.run(model, p, ctx).model;
}

/** Pěna na novém sedáku a opěráku lavice; smazané čalounění dosavadního dílce (`had`) se nevrací. Opěrák se čalouní až nad sedákem. */
function withBenchFoam(
  model: Model,
  id: Id,
  pattern: string,
  had: ReadonlySet<string>,
  ctx: CommandContext,
): Model {
  const c = cabinetOf(model, id);
  if (kitOf(c)?.kind !== 'bench') return model;
  const soft = { side: 'top', thickness: BENCH_FOAM };
  const m = had.has(KIT_SEAT) ? model : upholster(model, id, KIT_SEAT, soft, pattern, ctx);
  if (had.has(KIT_BACK)) return m;
  const seat = kitBoard(c, KIT_SEAT);
  const inset = { bottom: (seat?.thickness ?? 0) + BENCH_FOAM };
  return upholster(m, id, KIT_BACK, { side: 'front', thickness: BENCH_BACK_FOAM, inset }, pattern, ctx);
}

/** Uloží kus; `was` = kus před úpravou (jeho dílce čalounění nedostanou znovu). */
export function putKit(model: Model, c: Cabinet, pattern: string, ctx: CommandContext, was?: Cabinet): Model {
  const had = new Set((was?.boards ?? []).flatMap((b) => b.gen ?? []));
  return withBenchFoam(putCabinet(model, c), c.id, pattern, had, ctx);
}
