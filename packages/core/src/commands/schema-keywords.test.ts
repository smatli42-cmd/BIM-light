// Kontrola panelu 2026-12-29: parametr popsaný klíčovým slovem, které kontrola nezná (anyOf), propustil cokoli –
// předstěna měla výšku −5 mm. Každé schéma v registru smí použít jen slova, která validate umí.
import { expect, it } from 'vitest';
import { createCoreRegistry } from './index.ts';
import type { JsonSchema } from './schema.ts';

const KNOWN = new Set(
  `type description properties required additionalProperties items minItems maxItems uniqueItems minLength maxLength
  enum minimum maximum exclusiveMinimum pattern oneOf`.split(/\s+/),
);

function unknown(s: JsonSchema, at: string): string[] {
  return [
    ...Object.keys(s).flatMap((k) => (KNOWN.has(k) ? [] : `${at}: ${k}`)),
    ...Object.entries(s.properties ?? {}).flatMap(([k, x]) => unknown(x, `${at}.${k}`)),
    ...(s.items ? unknown(s.items, `${at}[]`) : []),
    ...(s.oneOf ?? []).flatMap((x) => unknown(x, `${at}|`)),
  ];
}

const registry = createCoreRegistry();

it('základ 15 / kontrola panelu: schéma příkazu i dotazu používá jen slova, která kontrola parametrů zná', () => {
  const all = [...registry.list(), ...registry.listQueries()];
  expect(all.flatMap((d) => unknown(d.params, d.name))).toEqual([]);
});
