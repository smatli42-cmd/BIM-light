// Průchod všemi vzorci šablony včetně bodů obrysu a dráhy (PS6): přejmenování míry a hledání, kde se míra
// používá. Tvary se neprocházejí po druzích – vzorec je každý text uvnitř `shape` kromě známých textových polí,
// takže nový druh tvaru (Rotace, Trubka, Přechod) funguje bez úpravy tohoto souboru.
import type { CustomTemplateDef, PartDef, PartShape, TemplateSeating } from '../custom-types.ts';
import { partMountOf, takesOf } from '../furniture-part.ts';
import { FormulaError } from '../formula/ast.ts';
import { namesIn } from '../formula/evaluate.ts';
import { parseFormula } from '../formula/parser.ts';

/** Texty ve tvaru, které nejsou vzorec. */
const NOT_FORMULA = new Set([
  ...['kind', 'axis', 'fit', 'profileId', 'plane', 'mode', 'edge', 'open', 'up'],
  ...['pattern', 'role', 'on', 'follow'],
]);

type Map1 = (f: string | number) => string | number;

function mapDeep(v: unknown, f: Map1): unknown {
  if (typeof v === 'string') return f(v);
  if (Array.isArray(v)) return v.map((x) => mapDeep(x, f));
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [
      k,
      (NOT_FORMULA.has(k) && typeof x !== 'object') || k.startsWith('$') ? x : mapDeep(x, f),
    ]),
  );
}

export const mapShape = (s: PartShape, f: Map1): PartShape => mapDeep(s, f) as PartShape;

function mapPart(p: PartDef, f: Map1): PartDef {
  const { id, name, role, from, join, shape, mirror, repeat, ...formulas } = p;
  return {
    id,
    name,
    role,
    ...(from && { from }),
    ...(join && { join: { ...join, radius: f(join.radius) } }),
    shape: mapShape(shape, f),
    ...(Object.fromEntries(Object.entries(formulas).map(([k, v]) => [k, f(v)])) as Pick<
      PartDef,
      'x' | 'y' | 'z'
    >),
    ...(repeat && { repeat: mapDeep(repeat, f) as NonNullable<PartDef['repeat']> }),
    ...(mirror && { mirror }),
  };
}

const mapSeating = ({ kinds, ...formulas }: TemplateSeating, f: Map1): TemplateSeating => ({
  kinds,
  ...Object.fromEntries(Object.entries(formulas).map(([k, v]) => [k, f(v)])),
});

/** Definice, ve které každý vzorec prošel funkcí `f`. */
export const mapFormulas = (d: CustomTemplateDef, f: Map1): CustomTemplateDef => ({
  ...d,
  parts: d.parts.map((p) => mapPart(p, f)),
  ...(d.derived && { derived: d.derived.map((x) => ({ ...x, formula: f(x.formula) })) }),
  ...(d.checks && { checks: d.checks.map((x) => ({ ...x, formula: f(x.formula) })) }),
  ...(d.seating && { seating: mapSeating(d.seating, f) }),
});

/** Jména ve vzorci; nečitelný vzorec žádná nemá. */
export function formulaNames(f: string | number): string[] {
  const node = parseFormula(f);
  return node instanceof FormulaError ? [] : namesIn(node).map((n) => n.name);
}

/** Vzorec s přejmenovanou mírou (jen celá jména, zbytek textu beze změny). */
export function renameIn(f: string | number, from: string, to: string): string | number {
  const node = parseFormula(f);
  if (typeof f === 'number' || node instanceof FormulaError) return f;
  const at = namesIn(node).filter((n) => n.name === from);
  return at.sort((a, b) => b.start - a.start).reduce((s, n) => s.slice(0, n.start) + to + s.slice(n.end), f);
}

/** Přejmenuje míru nebo vztah ve všech vzorcích. */
export function renameKey(d: CustomTemplateDef, from: string, to: string): CustomTemplateDef {
  const out = mapFormulas(d, (f) => renameIn(f, from, to));
  if (!d.takes) return out;
  const takes = Object.fromEntries(Object.entries(d.takes).map(([k, v]) => [k, v === from ? to : v]));
  return { ...out, takes };
}

export interface KeyUse {
  readonly partIds: readonly string[];
  readonly derived: readonly string[];
  readonly checks: readonly number[];
  /** Výška osazení nad deskou nebo okraj. */
  readonly seating?: true;
  /** Míra převzatá od stolu nebo police (díl nábytku). */
  readonly takes?: true;
}

/** Kde se míra nebo vztah používá (díly, vztahy, kontroly, osazení). */
export function usesOfKey(d: CustomTemplateDef, key: string): KeyUse {
  const uses = (f: string | number) => formulaNames(f).includes(key);
  const inPart = (p: PartDef) => {
    let hit = false;
    mapPart(p, (f) => ((hit ||= uses(f)), f));
    return hit;
  };
  const inSeating = () => {
    let hit = false;
    if (d.seating) mapSeating(d.seating, (f) => ((hit ||= uses(f)), f));
    return hit;
  };
  return {
    partIds: d.parts.filter(inPart).map((p) => p.id),
    derived: (d.derived ?? []).filter((x) => uses(x.formula)).map((x) => x.key),
    checks: (d.checks ?? []).flatMap((x, i) => (uses(x.formula) ? [i] : [])),
    ...(inSeating() && { seating: true }),
    ...(partMountOf(d) && Object.values(takesOf(d)).includes(key) && { takes: true }),
  };
}

/** Kde se používá česky („Deska, Noha, kontrola“); prázdné = nikde. */
export function useText(d: CustomTemplateDef, key: string): string {
  const u = usesOfKey(d, key);
  const names = u.partIds.map((id) => d.parts.find((p) => p.id === id)?.name ?? id);
  return [
    ...names,
    ...u.derived.map((k) => `vztah ${k}`),
    ...(u.checks.length ? ['kontrola'] : []),
    ...(u.seating ? ['osazení'] : []),
    ...(u.takes ? ['převzatý rozměr'] : []),
  ].join(', ');
}
