// Kontrola měkkého povrchu bez čísel (STAV-calouneni 4): vzor, vzorce, vrstvy s rolí šablony.
import type { FormulaIssue } from './formula/ast.ts';
import { didYouMean } from './formula/names.ts';
import { CUSHION_PATTERNS, type CushionShape } from './cushion-types.ts';
import { isFormula } from './validate-loft.ts';

const LAYERS = [
  ['base', 't', 'podklad'],
  ['cover', 't', 'potah'],
  ['buttons', 'd', 'knoflíky'],
  ['piping', 'd', 'lem'],
] as const;

/** Vrstva: známá role a vzorec míry. */
function layerIssues(s: CushionShape, path: string, roles: readonly string[], out: FormulaIssue[]) {
  for (const [key, size, name] of LAYERS) {
    const v = s[key] as Readonly<Record<string, unknown>> | undefined;
    if (v === undefined) continue;
    const role = String(v?.['role'] ?? '');
    if (!roles.includes(role))
      out.push({ path: `${path}.${key}.role`, message: `neznámá role „${role}“${didYouMean(role, roles)}` });
    if (!isFormula(v?.[size]))
      out.push({ path: `${path}.${key}.${size}`, message: `${name}: chybí vzorec nebo číslo` });
  }
}

/** Chyby tvaru `cushion` s cestou. */
export function cushionIssues(s: CushionShape, path: string, roles: readonly string[], out: FormulaIssue[]) {
  const known: readonly string[] = CUSHION_PATTERNS;
  if (!known.includes(s.pattern))
    out.push({
      path: `${path}.pattern`,
      message: `vzor „${String(s.pattern)}“ – ${known.join(', ')}${didYouMean(String(s.pattern), known)}`,
    });
  if (!isFormula(s.radius)) out.push({ path: `${path}.radius`, message: 'chybí zaoblení radius' });
  if (s.corner !== undefined && !isFormula(s.corner))
    out.push({ path: `${path}.corner`, message: 'zaoblení rohů je vzorec nebo číslo' });
  const p = s.pitch;
  const two = Array.isArray(p) && p.length === 2 && p.every(isFormula);
  if (p === undefined ? s.pattern !== 'plain' : !two && !isFormula(p))
    out.push({ path: `${path}.pitch`, message: 'rozteč prošití je vzorec, nebo [vzorec, vzorec]' });
  if (s.depth === undefined ? s.pattern !== 'plain' : !isFormula(s.depth))
    out.push({ path: `${path}.depth`, message: 'chybí hloubka prošití depth' });
  if (s.buttons && s.pattern !== 'squares' && s.pattern !== 'diamonds')
    out.push({
      path: `${path}.buttons`,
      message: 'knoflíky má jen vzor squares nebo diamonds (kde se švy kříží)',
    });
  layerIssues(s, path, roles, out);
}
