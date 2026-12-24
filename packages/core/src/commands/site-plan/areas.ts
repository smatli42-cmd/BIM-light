// Popis katastrálních území pro příkazy podkladů.
import { S, type JsonSchema } from '../schema.ts';

export const AREAS: JsonSchema = {
  type: 'array',
  maxItems: 50,
  items: S.object({ code: { type: 'integer' }, name: { type: 'string' }, digital: { type: 'boolean' } }, [
    'code',
    'name',
    'digital',
  ]),
  description: 'katastrální území výřezu: kód, název, má digitální mapu',
};
