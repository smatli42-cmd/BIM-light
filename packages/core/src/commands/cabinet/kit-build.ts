// Stavba lavice a recepčního pultu (menu nábytku E4): z mír uživatele (výška sedu, opěrák, pracovní výška…) korpus,
// dílce navíc (cabinet/kit.ts) a čalounění. Stejně staví šablona, vložení jedním příkazem i pozdější úprava.
import { KIT_BACK, KIT_SEAT, kitBoard, kitOf, rebuildKit, type KitSpec } from '../../cabinet/kit.ts';
import { roleThickness } from '../../cabinet/roles.ts';
import { cabinetSlidingProblem } from '../../cabinet/sliding.ts';
import { layoutSpaces, nextBoardId, rebuildCabinet, spacesProblem } from '../../cabinet/spaces.ts';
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
  const built = rebuildCabinet(c, corpus, spaces);
  if (!spec) return built;
  const panels = layoutSpaces(corpus, spaces, (r) => roleThickness(c.roles, r)).panels;
  const own = built.boards.filter((b) => !b.gen?.startsWith('kit:'));
  return { ...built, boards: [...own, ...rebuildKit(built, corpus, spec, panels, own, nextBoardId)] };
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

/** Pěna na sedáku a opěráku lavice, kde ještě není; opěrák se čalouní až nad sedákem. */
export function withBenchFoam(model: Model, id: Id, pattern: string, ctx: CommandContext): Model {
  const c = cabinetOf(model, id);
  if (kitOf(c)?.kind !== 'bench') return model;
  const m = upholster(model, id, KIT_SEAT, { side: 'top', thickness: BENCH_FOAM }, pattern, ctx);
  const seat = kitBoard(c, KIT_SEAT);
  const inset = { bottom: (seat?.thickness ?? 0) + BENCH_FOAM };
  return upholster(m, id, KIT_BACK, { side: 'front', thickness: BENCH_BACK_FOAM, inset }, pattern, ctx);
}

export const putKit = (model: Model, c: Cabinet, pattern: string, ctx: CommandContext): Model =>
  withBenchFoam(putCabinet(model, c), c.id, pattern, ctx);
