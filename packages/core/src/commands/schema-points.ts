// Body v parametrech příkazů (PM5-9): AI z pdf_outlines dostává body jako [x, y], příkazy chtějí {x, y}.
// Kde schéma čeká bod (objekt s povinnými x a y), převede se dvojice čísel na {x, y}; jinde nic.
import { isPointSchema, validate, type JsonSchema } from './schema.ts';

const isPair = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Kopie hodnoty, v níž jsou body [x, y] převedené na {x, y} podle schématu. */
export function coercePoints(s: JsonSchema, v: unknown): unknown {
  if (s.oneOf) {
    for (const alt of s.oneOf) {
      const c = coercePoints(alt, v);
      if (validate(alt, c).length === 0) return c;
    }
    return v;
  }
  if (isPointSchema(s) && isPair(v)) return { x: v[0], y: v[1] };
  if (Array.isArray(v) && s.items) return v.map((x) => coercePoints(s.items as JsonSchema, x));
  if (v && typeof v === 'object' && !Array.isArray(v) && s.properties) {
    const props = s.properties;
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, props[k] ? coercePoints(props[k], x) : x]),
    );
  }
  return v;
}
