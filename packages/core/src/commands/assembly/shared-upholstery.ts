// Vzor čalounění společného sedáku a opěráku v příkazech sestavy (STAV-calouneni 8).
import type { Cabinet } from '../../cabinet/types.ts';
import { fittingProblem } from '../../cabinet/custom-parts.ts';
import { setSharedPattern, sharedPattern } from '../../furniture-assembly/shared-upholstery.ts';
import type { Model } from '../../model/types.ts';
import { partSchema, type PartParam } from '../cabinet/part-type.ts';
import { mergedUpholstery, UPHOLSTERY_SCHEMA } from '../cabinet/upholstery-fields.ts';
import { withPattern } from '../cabinet/upholstery-pattern.ts';
import type { JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';

export interface SharedUpholstery extends PartParam {
  readonly cols?: number | null;
  readonly rows?: number | null;
  readonly gap?: number | null;
}

const base = partSchema(
  'vzor čalounění sedáku a opěráku (cabinet.partTemplates › upholstery): { template | typeId, params, ' +
    'materials, cols, rows, gap }; null = hladká pěna (výchozí). Nezadané zůstane; pěnu určuje foam, zaoblení míry vzoru',
) as JsonSchema & { properties: Record<string, JsonSchema> };
const { cols, rows, gap } = UPHOLSTERY_SCHEMA as Record<'cols' | 'rows' | 'gap', JsonSchema>;

export const SHARED_UPHOLSTERY: JsonSchema = {
  oneOf: [{ ...base, properties: { ...base.properties, cols, rows, gap } }, { type: 'null' }],
  description: base.description ?? '',
};

/** Proč vzor na díl nejde; null = v pořádku. */
const patternProblem = (m: Model, c: Cabinet): string | null =>
  (c.fittings ?? []).map((x) => fittingProblem(m, c, x)).find(Boolean) ?? null;

/**
 * Díl se zadaným vzorem; bez pole vzor zůstane. Vzor, který se na díl nevejde, příkaz odmítne – hladká pěna by
 * zmizela a místo ní nic. Vada, kterou díl měl už předtím (`before`), jinou úpravu nezdrží.
 */
export function withSharedUpholstery(
  m: Model,
  ctx: CommandContext,
  c: Cabinet,
  u: SharedUpholstery | null | undefined,
  before?: Cabinet,
): { model: Model; cabinet: Cabinet } {
  const out = patterned(m, ctx, c, u);
  const why = patternProblem(out.model, out.cabinet);
  if (why && (u || !before || why !== patternProblem(m, before))) return fail('invalid', why);
  return out;
}

function patterned(
  m: Model,
  ctx: CommandContext,
  c: Cabinet,
  u: SharedUpholstery | null | undefined,
): { model: Model; cabinet: Cabinet } {
  if (u === undefined) return { model: m, cabinet: c };
  if (c.shared?.kind !== 'seat' && c.shared?.kind !== 'backrest')
    return fail('invalid-params', 'upholstery: vzor čalounění má jen sedák (seat) a opěrák (backrest)');
  if (u === null) return { model: m, cabinet: setSharedPattern(c, null) };
  const old = sharedPattern(c);
  const { cols, rows, gap, ...given } = u;
  const part =
    given.template || given.typeId ? given : { ...given, ...(old?.typeId && { typeId: old.typeId }) };
  const base = old ?? { id: '', kind: 'upholstery' as const, host: '' };
  const { model, fitting } = withPattern(m, ctx, base, part);
  const { typeId, params } = fitting;
  // Nezadaná pole a míry kusu zůstanou, nový vzor si potah nechá – stejně jako čalounění dílce.
  const grid = mergedUpholstery(base, {
    ...(cols !== undefined && { cols }),
    ...(rows !== undefined && { rows }),
    ...(gap !== undefined && { gap }),
  });
  const kept = { ...(typeId && { typeId }), ...(params && { params }), ...grid };
  return { model, cabinet: setSharedPattern(c, kept) };
}
