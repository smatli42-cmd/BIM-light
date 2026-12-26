// Tvar kování ze šablony v příkazech (STAV-tvary-3d D, menu nábytku E7): konzole police, noha z AI, podnož, čalounění.
import { feetHeight, FEET_HEIGHT } from '../../cabinet/custom-feet.ts';
import { fittingProblem } from '../../cabinet/custom-parts.ts';
import type { CabinetFitting, FittingKind } from '../../cabinet/fittings.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { PartMount } from '../../item-template/furniture-part.ts';
import type { Model } from '../../model/types.ts';
import { fail, type CommandContext } from '../types.ts';
import { partTypeFor, type PartParam } from './part-type.ts';
import type { UpholsteryInput } from './upholstery-fields.ts';
import { checkPatternParams, withPattern } from './upholstery-pattern.ts';

const MOUNTS: Partial<Record<FittingKind, PartMount>> = {
  bracket: 'shelfSupport',
  foot: 'leg',
  base: 'tableBase',
};

/** Díl, který na dílec nejde, se nezaloží – jinak by čněl do vzduchu bez hlášky. */
export function checkPart(m: Model, c: Cabinet, f: CabinetFitting, params?: UpholsteryInput['params']): void {
  checkPatternParams(m, f, params);
  const why = fittingProblem(m, c, f);
  if (why) fail('invalid', why);
}

/** Typ dílu ze vstupu (null = hotové kování, bez pole = dosavadní); model s případným novým typem. */
export function withPart(
  model: Model,
  ctx: CommandContext,
  f: CabinetFitting,
  part: PartParam | null | undefined,
): { model: Model; fitting: CabinetFitting } {
  if (f.kind === 'upholstery') return withPattern(model, ctx, f, part);
  if (f.kind === 'base' && !(part ?? (part === undefined && f.typeId)))
    fail('invalid-params', 'part: podnož potřebuje šablonu s uložením tableBase (cabinet.partTemplates)');
  const { typeId: _old, ...plain } = f;
  if (part === undefined) return { model, fitting: f };
  if (part === null) return { model, fitting: plain };
  const mount =
    MOUNTS[f.kind] ??
    fail(
      'invalid-params',
      'part: vlastní tvar má jen konzole police (bracket), noha (foot), podnož (base) a čalounění (upholstery)',
    );
  const { model: m, typeId } = partTypeFor(model, ctx, mount, part, 'part');
  // Pevná výška šablony platí i pod dnem.
  const height =
    f.kind === 'foot' || f.kind === 'base'
      ? { height: feetHeight(m, typeId, f.kind, f.height ?? FEET_HEIGHT) }
      : {};
  return { model: m, fitting: { ...plain, ...height, typeId } };
}
