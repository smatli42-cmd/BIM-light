// Meze pole v panelu nástroje podle popisu parametru příkazu, který prvek vloží: co by příkaz při vložení odmítl,
// odmítne pole hned při psaní (kontrola editorů 2026-12-29).
import type { JsonSchema } from '@bim-light/core';
import type { NumberLimits } from '../ui/kit/typed-number.ts';
import type { Session } from './session.ts';

export function limitsOfSchema(p: JsonSchema | undefined): NumberLimits {
  const n = p?.oneOf?.find((x) => x.type === 'number' || x.type === 'integer') ?? p;
  return { min: n?.minimum, max: n?.maximum, above: n?.exclusiveMinimum, whole: n?.type === 'integer' };
}

/** Meze parametru `key` příkazu `command`. */
export const paramLimits = (s: Session, command: string, key: string): NumberLimits =>
  limitsOfSchema(s.registry.get(command)?.params.properties?.[key]);
