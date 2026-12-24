// Díly vlastní šablony na čísla (navrh-p2b-sablony 4.2, PS2): `when`, `repeat` (i, n), `mirror` podle osy
// kusu (střed obálky dílů bez zrcadlení), kvádr / zaoblený kvádr; PS3 válec, vytažený obrys a profil po
// dráze (shapes.ts, tělesa v `pieces`). Chyby s cestou (`parts[1].dz: …`).
import type { Vec2 } from '../geometry/index.ts';
import { mapMesh, MAX_TRIANGLES, triangleCount, type TriMesh } from '../mesh/index.ts';
import { FormulaError, issueOf, type FormulaIssue, type FormulaValue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';
import { MAX_PARTS, MAX_REPEAT, MAX_SOLIDS } from './formula/limits.ts';
import {
  CUT_ROLE,
  MESH_SHAPE_KINDS,
  VOID_ROLE,
  type Formula,
  type PartAxis,
  type PartDef,
  type PartShapeKind,
} from './custom-types.ts';
import type { CushionInfo } from './cushion-types.ts';
import type { Cavity } from './loft-shell.ts';
import { joinParts, joinRoot } from './join-parts.ts';
import { withLayers } from './part-layers.ts';
import { withoutCavity, subtractParts } from './subtract-parts.ts';
import { shapeGeometry, type SolidPiece, type TemplateProfiles } from './shapes.ts';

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
  /** Odečítaný díl (má i `cut`): vyřízne se z ostatních dílů, hostitele se netýká. */
  readonly void?: true;
  /** Tvar dílu (PS3); chybí = kvádr. */
  readonly kind?: Exclude<PartShapeKind, 'box' | 'roundedBox'>;
  /** Osa válce a vytažení. */
  readonly axis?: PartAxis;
  /** Tělesa jiného tvaru než kvádr (konvexní hranoly v soustavě kusu). */
  readonly pieces?: readonly SolidPiece[];
  /** Obrys v půdorysu (válec a obrys s osou z). */
  readonly outline?: readonly Vec2[];
  /** Těleso ze sítě trojúhelníků v soustavě kusu (navrh-3d-tvary T1); obálka je v x…dz. */
  readonly mesh?: TriMesh;
  /** Dutina skořepiny před odečtením (hotový díl ji už nemá). */
  readonly cavity?: Cavity;
  /** Poloměr spoje před sloučením s jiným dílem (hotový díl ho už nemá). */
  readonly fillet?: number;
  /** Těleso celé schované pod potahem: kreslí se jen v řezu. */
  readonly inside?: true;
  /** Údaje čalounění pro výpis (nese je pěna). */
  readonly cushion?: CushionInfo;
  /** Vrstva měkkého povrchu (podklad, potah, knoflíky, lem) – patří k předchozí pěně. */
  readonly layer?: true;
  /** Skořepina bez dutiny: povrch, který se potahuje (STAV-calouneni 10). */
  readonly skin?: TriMesh;
}

export interface PartsResult {
  readonly solids: readonly PartSolid[];
  readonly issues: readonly FormulaIssue[];
  /** Upozornění, která výpočtu nebrání (odečítaný díl se ničeho nedotýká). */
  readonly notes?: readonly string[];
}

const DIMS = ['x', 'y', 'z', 'dx', 'dy', 'dz'] as const;
type Size = 'dx' | 'dy' | 'dz';
const ALONG: Readonly<Record<PartAxis, Size>> = { x: 'dx', y: 'dy', z: 'dz' };

/** Rozměry, které tvar potřebuje (vytažení exact jen po ose, profil po dráze, sítě žádný). */
export function neededSizes(p: PartDef): readonly Size[] {
  const kind = p.shape?.kind;
  if (kind === 'pathProfile' || (MESH_SHAPE_KINDS.includes(kind) && kind !== 'cushion')) return [];
  if (p.shape?.kind === 'extrusion' && p.shape.fit === 'exact') return [ALONG[p.shape.axis]];
  return ['dx', 'dy', 'dz'];
}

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

/** Poloměr spoje dílu s `join`; null = díl se neslučuje nebo je ve vzorci chyba. */
function joinRadius(p: PartDef, path: string, scope: FormulaScope, issues: FormulaIssue[]): number | null {
  const r = p.join ? num(p.join.radius, scope, `${path}.join.radius`, issues) : null;
  if (r !== null && r < 0)
    issues.push({ path: `${path}.join.radius`, message: 'poloměr nesmí být záporný (0 = ostrý spoj)' });
  return r;
}

/** Jedna kopie dílu: rozměry, posun kopie, zaoblení; čalounění má víc těles. */
function solidsOf(
  p: PartDef,
  path: string,
  scope: FormulaScope,
  i: number,
  issues: FormulaIssue[],
  profiles: TemplateProfiles,
): readonly PartSolid[] | null {
  const before = issues.length;
  const need = neededSizes(p);
  const value = (k: (typeof DIMS)[number]) => {
    const f = p[k];
    if (f === undefined || (k.startsWith('d') && !need.includes(k as Size))) return 0;
    return num(f, scope, `${path}.${k}`, issues) ?? 0;
  };
  const v = Object.fromEntries(DIMS.map((k) => [k, value(k)])) as Record<(typeof DIMS)[number], number>;
  const step = (k: 'dx' | 'dy' | 'dz'): number => {
    const f = p.repeat?.[k];
    return f === undefined ? 0 : i * (num(f, scope, `${path}.repeat.${k}`, issues) ?? 0);
  };
  const r = p.shape.kind === 'roundedBox' ? (num(p.shape.r, scope, `${path}.shape.r`, issues) ?? 0) : 0;
  const fillet = joinRadius(p, path, scope, issues);
  if (issues.length > before) return null;
  const s = { x: v.x + step('dx'), y: v.y + step('dy'), z: v.z + step('dz'), dx: v.dx, dy: v.dy, dz: v.dz };
  for (const k of need)
    if (!(s[k] > 0))
      issues.push({ path: `${path}.${k}`, message: `rozměr ${round(s[k])} – musí být kladný` });
  if (r < 0 || (r > 0 && 2 * r > Math.min(s.dx, s.dy)))
    issues.push({ path: `${path}.shape.r`, message: `zaoblení ${round(r)} – nejvýš polovina kratší strany` });
  if (issues.length > before) return null;
  const isVoid = p.role === VOID_ROLE;
  const base = {
    ...{ part: p.id, name: p.name, role: p.role, r, cut: isVoid || p.role === CUT_ROLE },
    ...(isVoid && { void: true as const }),
    ...(fillet !== null && { fillet }),
  };
  if (p.shape.kind === 'box' || p.shape.kind === 'roundedBox') return [{ ...base, ...s }];
  const g = shapeGeometry(p.shape, s, { path, scope, profiles, issues });
  if (!g) return null;
  const solid: PartSolid = {
    ...base,
    ...g.box,
    kind: p.shape.kind,
    ...('axis' in p.shape && { axis: p.shape.axis }),
    ...(g.mesh ? { mesh: g.mesh } : { pieces: g.pieces }),
    ...(g.outline && { outline: g.outline }),
    ...(g.cavity && { cavity: g.cavity }),
  };
  return withLayers(solid, g);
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
  const flip = <T extends { x: number; y: number }>(q: T): T =>
    axis === 'x' ? { ...q, x: box.w - q.x } : { ...q, y: box.d - q.y };
  const moved = axis === 'x' ? { ...s, x: box.w - s.x - s.dx } : { ...s, y: box.d - s.y - s.dy };
  return {
    ...moved,
    ...(s.pieces && { pieces: s.pieces.map((p) => ({ a: p.a.map(flip), b: p.b.map(flip) })) }),
    ...(s.outline && { outline: s.outline.map(flip).reverse() }),
    ...(s.mesh && { mesh: mapMesh(s.mesh, flip, true) }),
    ...(s.cavity && {
      cavity: {
        ...s.cavity,
        inset: mapMesh(s.cavity.inset, flip, true),
        ...(s.cavity.keep && { keep: mapMesh(s.cavity.keep, flip, true) }),
      },
    }),
  };
}

/** Obálka těles (bez výřezů) od počátku kusu: šířka, hloubka, výška. */
export function envelopeOf(solids: readonly PartSolid[]): { w: number; d: number; h: number } {
  const body = solids.filter((s) => !s.cut);
  const max = (f: (s: PartSolid) => number): number => Math.max(0, ...body.map(f));
  return { w: max((s) => s.x + s.dx), d: max((s) => s.y + s.dy), h: max((s) => s.z + s.dz) };
}

/** Součet trojúhelníků sítí kusu nad limit (navrh-3d-tvary 5.3): chyba u dílu, který ho překročí. */
export function meshLimitIssue(parts: readonly PartDef[], solids: readonly PartSolid[]): FormulaIssue | null {
  let sum = 0;
  for (const s of solids) {
    if (!s.mesh) continue;
    sum += triangleCount(s.mesh);
    if (sum <= MAX_TRIANGLES) continue;
    const k = parts.findIndex((p) => p.id === s.part);
    return {
      path: `parts[${k}].shape`,
      message: `sítě kusu mají přes ${MAX_TRIANGLES} trojúhelníků – zmenši počet dílků (segments) nebo kopií`,
    };
  }
  return null;
}

/** Všechny díly šablony na čísla v rozsahu hodnot `scope` (míry a vztahy). */
export function evaluateParts(
  parts: readonly PartDef[],
  scope: FormulaScope,
  profiles: TemplateProfiles = {},
): PartsResult {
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
      const own = solidsOf(p, path, withRepeat(scope, i, n), i, issues, profiles);
      if (!own) break;
      plain.push(...own);
      const { mirror } = p;
      if (mirror) mirrors.push(...own.map((solid) => ({ solid, axis: mirror })));
    }
  });
  const box = envelopeOf(plain);
  const solids = [...plain, ...mirrors.map((m) => mirrored(m.solid, m.axis, box))];
  if (solids.length > MAX_SOLIDS)
    return {
      solids: [],
      issues: [...issues, { path: 'parts', message: `${solids.length} těles, nejvýš ${MAX_SOLIDS}` }],
    };
  const early = meshLimitIssue(parts, solids);
  if (early || issues.length)
    return { solids: early ? [] : solids.map(withoutCavity), issues: early ? [...issues, early] : issues };
  const whole = joinParts(parts, solids);
  if (whole.issues.length) return { ...whole, solids: whole.solids.map(withoutCavity) };
  // Odečítat ze sloučeného dílu jde i pod jménem dílu, který v něm splynul.
  const cuts = parts.map((p) => (p.from ? { ...p, from: p.from.map((id) => joinRoot(parts, id)) } : p));
  const done = subtractParts(cuts, whole.solids);
  const heavy = meshLimitIssue(parts, done.solids);
  return heavy ? { solids: [], issues: [heavy] } : { ...done, notes: [...whole.notes, ...done.notes] };
}
