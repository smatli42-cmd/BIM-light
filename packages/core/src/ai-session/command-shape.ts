// Zkrácení výsledku dotazu pro AI (command.run › fields, limit, offset): seznam stěn celého domu má desítky tisíc
// znaků, AI z něj často potřebuje jen id a název. Zápisů se netýká.
import type { ToolReply } from './session.ts';

export interface ResultShape {
  readonly fields?: readonly string[];
  readonly limit?: number;
  readonly offset?: number;
}

const count = (v: unknown, min: number) => Number.isInteger(v) && (v as number) >= min;

/** Zkrácení z parametrů command.run; text = chyba, null = celý výsledek. */
export function resultShape(p: Record<string, unknown>): ResultShape | string | null {
  const { fields, limit, offset } = p;
  if (
    fields !== undefined &&
    !(Array.isArray(fields) && fields.length && fields.every((f) => typeof f === 'string'))
  )
    return 'fields: má být neprázdné pole názvů polí, např. ["id", "name"]';
  if (limit !== undefined && !count(limit, 1)) return 'limit: má být celé číslo od 1';
  if (offset !== undefined && !count(offset, 0)) return 'offset: má být celé číslo od 0';
  return fields === undefined && limit === undefined && offset === undefined ? null : (p as ResultShape);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Výsledek dotazu jen s vybranými poli a částí seznamu; neznámé pole = chyba se seznamem polí, která jsou. */
export function shapeResult(data: unknown, s: ResultShape): ToolReply {
  const list = Array.isArray(data) ? (data as unknown[]) : null;
  const fail = (message: string): ToolReply => ({ ok: false, error: { code: 'invalid-params', message } });
  if (!list && (s.limit !== undefined || s.offset !== undefined))
    return fail('limit a offset jdou jen u dotazu, který vrací seznam – tento vrací objekt (zkus fields)');
  const known = new Set((list ?? [data]).flatMap((v) => (isObj(v) ? Object.keys(v) : [])));
  const bad = known.size ? (s.fields ?? []).filter((f) => !known.has(f)) : [];
  if (bad.length) return fail(`fields: ${bad.join(', ')} ve výsledku není. Je tam: ${[...known].join(', ')}`);
  const pick = (v: unknown) =>
    s.fields && isObj(v) ? Object.fromEntries(s.fields.filter((f) => f in v).map((f) => [f, v[f]])) : v;
  if (!list) return { ok: true, data: pick(data) };
  if (s.limit === undefined && s.offset === undefined) return { ok: true, data: list.map(pick) };
  const from = s.offset ?? 0;
  const items = list.slice(from, s.limit === undefined ? undefined : from + s.limit).map(pick);
  const next = from + items.length;
  return {
    ok: true,
    data: { total: list.length, items, ...(next < list.length ? { nextOffset: next } : {}) },
  };
}
