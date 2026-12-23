// Zátěžová zkouška: náhodné parametry příkazu z jeho schématu. Id bere z modelu, míry z rozsahů obvyklých
// v domě, občas mez nebo nesmysl – příkaz ho musí řádně odmítnout, ne spadnout.
import type { JsonSchema } from '../../commands/schema.ts';
import { isPointSchema } from '../../commands/schema.ts';
import type { Model } from '../../model/types.ts';
import { pick, type Rng } from '../../standards/fuzz.ts';
import { candidates, innerIds, recordOf } from './ids.ts';

interface Ctx {
  readonly m: Model;
  readonly command: string;
  readonly r: Rng;
  /** Záznamy už zvolených vlastníků (skříň → její díly). */
  readonly owners: unknown[];
}

const LENGTHS = [0, 1, 50, 100, 150, 300, 600, 900, 1000, 1250, 2100, 2800, 4000, 6000, -300, -1500, 12000];
const ODD = [0.001, 0.4999, 1e6, -1e6, 33333.333];
const COORDS = [0, 1000, 2000, 3000, 4500, 6000, 9000, -1000, 12000];
const MANY = 6;
const TEXTS = ['Zkouška', 'A1', 'Zdivo 300', '', '1.NP', 'Ž/ß „x“', '#ff8800', '=1+1', 'main'];

const chance = (r: Rng, p: number) => r() < p;
const coord = (r: Rng) => pick(r, COORDS) + (chance(r, 0.5) ? Math.round(r() * 3000) : 0);

function numberFor(c: Ctx, s: JsonSchema, key: string): number {
  const { r } = c;
  const lo = s.minimum ?? s.exclusiveMinimum;
  const whole = s.type === 'integer';
  let v: number;
  if (lo !== undefined && s.maximum !== undefined)
    v = chance(r, 0.2) ? pick(r, [lo, s.maximum]) : lo + r() * (s.maximum - lo);
  else if (whole) v = Math.floor(r() * 5);
  else if (/angle|deg|rotation/i.test(key)) v = pick(r, [0, 15, 30, 45, 90, 180, 270, -90, 360, r() * 360]);
  else if (/^(x|y)$/.test(key)) v = coord(r);
  else if (/scale|factor|frac|ratio/i.test(key)) v = pick(r, [0.5, 1, 2, 50, 100]);
  else v = chance(r, 0.04) ? pick(r, ODD) : pick(r, LENGTHS);
  if (lo !== undefined && v < lo) v = lo + Math.abs(v);
  if (s.exclusiveMinimum !== undefined && v <= s.exclusiveMinimum) v = s.exclusiveMinimum + 1;
  if (s.maximum !== undefined && v > s.maximum) v = s.maximum;
  // Stovky kopií nic nového nezkusí, jen by další kroky trvaly minuty.
  if (/count/i.test(key) && v > MANY && MANY >= (lo ?? 0)) v = MANY;
  return whole ? Math.round(v) : v;
}

function idFor(c: Ctx, key: string): string | null {
  // Členy skupiny a sestavy ber z té už zvolené – cizí prvek příkaz jen odmítne.
  const members = /^memberIds?$/.test(key)
    ? c.owners.flatMap((o) => (o as { memberIds?: string[] }).memberIds ?? [])
    : [];
  const ids = members.length ? members : candidates(c.m, c.command, key);
  const list = ids ?? (/(Id|Ids|^id|^ids|part|^a|^b)$/.test(key) ? c.owners.flatMap((o) => innerIds(o)) : []);
  if (!list.length) return null;
  const id = pick(c.r, list);
  const rec = recordOf(c.m, id);
  if (rec) c.owners.push(rec);
  return id;
}

function textFor(c: Ctx, s: JsonSchema, key: string): string {
  const id = chance(c.r, 0.02) ? null : idFor(c, key);
  if (id !== null) return id;
  if (s.pattern?.includes('#') || /color/i.test(key)) return pick(c.r, ['#112233', '#ff0000', '#ffffff']);
  if (s.pattern && /\\d\{4\}/.test(s.pattern)) return '2026-06-21';
  return /(Id|^ids?|^a|^b|^wall[AB])$/.test(key) ? 'neexistuje' : pick(c.r, TEXTS);
}

/** Uzavřený obrys: obdélník, L, občas i nesmyslný (náhodné body). */
function ring(r: Rng, want: number): { x: number; y: number }[] {
  const [x, y] = [coord(r), coord(r)];
  const [w, h] = [500 + Math.round(r() * 5000), 500 + Math.round(r() * 5000)];
  if (chance(r, 0.12)) return Array.from({ length: Math.max(want, 3) }, () => ({ x: coord(r), y: coord(r) }));
  const p = (dx: number, dy: number) => ({ x: x + dx, y: y + dy });
  if (chance(r, 0.3)) return [p(0, 0), p(w, 0), p(w, h / 2), p(w / 2, h / 2), p(w / 2, h), p(0, h)];
  return [p(0, 0), p(w, 0), p(w, h), p(0, h)];
}

function arrayFor(c: Ctx, s: JsonSchema, key: string): unknown[] {
  const min = s.minItems ?? 0;
  if (s.items && isPointSchema(s.items) && min >= 2) return ring(c.r, min);
  const n = Math.min(Math.max(min, pick(c.r, [1, 1, 1, 2, 3, chance(c.r, 0.1) ? 0 : 1])), s.maxItems ?? 9);
  const out = Array.from({ length: n }, () => valueFor(c, s.items ?? {}, key));
  // Seznam id se opakováním jen plete; stejné id dvakrát ale občas necháme.
  return chance(c.r, 0.05) ? out : out.filter((v, i) => typeof v !== 'string' || out.indexOf(v) === i);
}

function objectFor(c: Ctx, s: JsonSchema): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const all = Object.entries(s.properties ?? {});
  const need = new Set(s.required ?? []);
  const optional = all.length - need.size;
  // U příkazů s mnoha volbami jen pár najednou, jinak se skoro vždy některé vylučují.
  const p = pick(c.r, [0, 1.2 / Math.max(optional, 1), 2.5 / Math.max(optional, 1), 0.5]);
  for (const [k, sub] of all) if (need.has(k) || chance(c.r, p)) out[k] = valueFor(c, sub, k);
  return out;
}

export function valueFor(c: Ctx, s: JsonSchema, key: string): unknown {
  if (s.oneOf) return valueFor(c, pick(c.r, s.oneOf), key);
  if (s.enum) return pick(c.r, s.enum);
  switch (s.type) {
    case 'object':
      return objectFor(c, s);
    case 'array':
      return arrayFor(c, s, key);
    case 'string':
      return textFor(c, s, key);
    case 'number':
    case 'integer':
      return numberFor(c, s, key);
    case 'boolean':
      return chance(c.r, 0.5);
    case 'null':
      return null;
    default:
      return pick(c.r, [null, 1, 'x', { x: 0, y: 0 }]);
  }
}

/** Náhodné parametry příkazu (nebo dotazu) podle jeho schématu. */
export function randomParams(m: Model, command: string, schema: JsonSchema, r: Rng): unknown {
  return valueFor({ m, command, r, owners: [] }, schema, '');
}
