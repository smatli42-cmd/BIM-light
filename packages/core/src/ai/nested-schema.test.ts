// Úplnost schémat i uvnitř (nález 44-1): vnořený „objekt“ bez vlastností nebo pole bez popisu položek nedá AI
// žádnou oporu. Volné tvary, které už jsou (balíčky souborů, slovníky podle id, parametry šablon), jsou
// v open-schemas.ts – seznam smí jen ubývat, nový parametr se popíše.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { OPEN_SCHEMAS } from './open-schemas.ts';

const R = 'základy 6, 15 (nález 44-1)';

interface Node {
  type?: unknown;
  properties?: Record<string, Node>;
  items?: Node;
  prefixItems?: unknown;
  additionalProperties?: unknown;
  oneOf?: Node[];
  anyOf?: Node[];
}

function open(s: Node, path: string, out: Set<string>): void {
  const variants = [...(s.oneOf ?? []), ...(s.anyOf ?? [])];
  const values = typeof s.additionalProperties === 'object' ? (s.additionalProperties as Node) : undefined;
  if (s.type === 'object' && !s.properties && !variants.length && !values) out.add(path);
  if (s.type === 'array' && !s.items && !s.prefixItems) out.add(`${path}[]`);
  for (const [k, v] of Object.entries(s.properties ?? {})) open(v, `${path}.${k}`, out);
  if (s.items) open(s.items, `${path}[]`, out);
  if (values) open(values, `${path}.*`, out);
  for (const v of variants) open(v, path, out);
}

describe(`${R}: vnořená schémata nástrojů`, () => {
  const found = new Set<string>();
  for (const t of createCoreRegistry().toolDescriptions()) open(t.inputSchema as Node, t.name, found);
  const known = OPEN_SCHEMAS;

  it(`${R}: žádný nový parametr bez popsaného tvaru`, () => {
    expect([...found].filter((p) => !known.includes(p))).toEqual([]);
  });

  it(`${R}: seznam výjimek neobsahuje nic, co už popsané je`, () => {
    expect(known.filter((p) => !found.has(p))).toEqual([]);
  });
});
