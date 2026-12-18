// Díly vlastní šablony na čísla (navrh-p2b-sablony 4.2, PS2): `when`, `repeat` (i, n), `mirror` podle osy
// kusu (střed obálky dílů bez zrcadlení), kvádr / zaoblený kvádr. Chyby s cestou (`parts[1].dz: …`).
import { FormulaError, issueOf, type FormulaIssue, type FormulaValue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';
import { MAX_PARTS, MAX_REPEAT, MAX_SOLIDS } from './formula/limits.ts';
import { CUT_ROLE, type Formula, type PartDef } from './custom-types.ts';

/** Díl na číslech: jedna kopie jednoho dílu. */
export interface PartSolid {
  readonly part: string;
  readonly name: string;
  readonly role: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  /** Zaoblení svislých hran (roundedBox); 0 = kvádr. */
  readonly r: number;
  /** Díl výřez (J6): nekreslí se, vyřízne otvor v hostiteli. */
  readonly cut: boolean;
}

export interface PartsResult {
  readonly solids: readonly PartSolid[];
  readonly issues: readonly FormulaIssue[];
}

const DIMS = ['x', 'y', 'z', 'dx', 'dy', 'dz'] as const;

function num(f: Formula, scope: FormulaScope, path: string, issues: FormulaIssue[]): number | null {
  const v = evaluateNumber(f, scope);
  if (v instanceof FormulaError) {
    issues.push(issueOf(path, v));
    return null;
  }
  return v;
}

const withRepeat = (scope: FormulaScope, i: number, n: number): FormulaScope =>
  new Map<string, FormulaValue>([...scope, ['i', i], ['n', n]]);

function copyCount(p: PartDef, path: string, scope: FormulaScope, issues: FormulaIssue[]): number {
  if (!p.repeat) return 1;
  const n = num(p.repeat.count, scope, `${path}.repeat.count`, issues);
  if (n === null) return 0;
  if (!Number.isInteger(n) || n < 0 || n > MAX_REPEAT) {
    issues.push({ path: `${path}.repeat.count`, message: `počet kopií ${n} – celé číslo 0…${MAX_REPEAT}` });
    return 0;
  }
  return n;
}

/** Jedna kopie dílu: rozměry, posun kopie, zaoblení. */
function solidOf(
  p: PartDef,
  path: string,
  scope: FormulaScope,
  i: number,
  issues: FormulaIssue[],
): PartSolid | null {
  const before = issues.length;
  const v = Object.fromEntries(DIMS.map((k) => [k, num(p[k], scope, `${path}.${k}`, issues) ?? 0])) as Record<
    (typeof DIMS)[number],
    number
  >;
  const step = (k: 'dx' | 'dy' | 'dz'): number => {
    const f = p.repeat?.[k];
    return f === undefined ? 0 : i * (num(f, scope, `${path}.repeat.${k}`, issues) ?? 0);
  };
  const r = p.shape.kind === 'roundedBox' ? (num(p.shape.r, scope, `${path}.shape.r`, issues) ?? 0) : 0;
  if (issues.length > before) return null;
  const s = { x: v.x + step('dx'), y: v.y + step('dy'), z: v.z + step('dz'), dx: v.dx, dy: v.dy, dz: v.dz };
  for (const k of ['dx', 'dy', 'dz'] as const)
    if (!(s[k] > 0))
      issues.push({ path: `${path}.${k}`, message: `rozměr ${round(s[k])} – musí být kladný` });
  if (r < 0 || 2 * r > Math.min(s.dx, s.dy))
    issues.push({ path: `${path}.shape.r`, message: `zaoblení ${round(r)} – nejvýš polovina kratší strany` });
  if (issues.length > before) return null;
  return { part: p.id, name: p.name, role: p.role, ...s, r, cut: p.role === CUT_ROLE };
}

const round = (x: number): number => Math.round(x * 10) / 10;

/** Díl platí (`when`)? Chyba vzorce = díl chybí a chyba se hlásí. */
function shown(p: PartDef, path: string, scope: FormulaScope, issues: FormulaIssue[]): boolean {
  if (p.when === undefined) return true;
  const v = num(p.when, scope, `${path}.when`, issues);
  return v !== null && v !== 0;
}

/** Zrcadlová kopie podle osy kusu (x = šířka / 2, y = hloubka / 2 obálky dílů bez zrcadlení). */
function mirrored(s: PartSolid, axis: 'x' | 'y', box: { w: number; d: number }): PartSolid {
  return axis === 'x' ? { ...s, x: box.w - s.x - s.dx } : { ...s, y: box.d - s.y - s.dy };
}

/** Obálka těles (bez výřezů) od počátku kusu: šířka, hloubka, výška. */
export function envelopeOf(solids: readonly PartSolid[]): { w: number; d: number; h: number } {
  const body = solids.filter((s) => !s.cut);
  const max = (f: (s: PartSolid) => number): number => Math.max(0, ...body.map(f));
  return { w: max((s) => s.x + s.dx), d: max((s) => s.y + s.dy), h: max((s) => s.z + s.dz) };
}

/** Všechny díly šablony na čísla v rozsahu hodnot `scope` (míry a vztahy). */
export function evaluateParts(parts: readonly PartDef[], scope: FormulaScope): PartsResult {
  const issues: FormulaIssue[] = [];
  if (parts.length > MAX_PARTS)
    return {
      solids: [],
      issues: [{ path: 'parts', message: `šablona má ${parts.length} dílů, nejvýš ${MAX_PARTS}` }],
    };
  const plain: PartSolid[] = [];
  const mirrors: { solid: PartSolid; axis: 'x' | 'y' }[] = [];
  parts.forEach((p, k) => {
    const path = `parts[${k}]`;
    if (!shown(p, path, scope, issues)) return;
    const n = copyCount(p, path, scope, issues);
    for (let i = 0; i < n; i++) {
      const s = solidOf(p, path, withRepeat(scope, i, n), i, issues);
      if (!s) break;
      plain.push(s);
      if (p.mirror) mirrors.push({ solid: s, axis: p.mirror });
    }
  });
  const box = envelopeOf(plain);
  const solids = [...plain, ...mirrors.map((m) => mirrored(m.solid, m.axis, box))];
  if (solids.length > MAX_SOLIDS)
    return {
      solids: [],
      issues: [...issues, { path: 'parts', message: `${solids.length} těles, nejvýš ${MAX_SOLIDS}` }],
    };
  return { solids, issues };
}
