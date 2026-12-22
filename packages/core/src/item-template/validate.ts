// Kontrola definice vlastní šablony (navrh-p2b-sablony 6.1, PS2): tvar dat, míry, role, díly, funkce
// a uložení (J6). Výpočet při výchozích mírách dělá evaluate.ts; tady jen to, co se dá zjistit bez čísel.
import type { FormulaIssue } from './formula/ast.ts';
import { didYouMean } from './formula/names.ts';
import { validateParams } from './measures.ts';
import {
  CUT_ROLE,
  MESH_SHAPE_KINDS,
  ITEM_FUNCTIONS,
  ITEM_MOUNT_KINDS,
  type CustomTemplateDef,
  type PartDef,
} from './custom-types.ts';
import { neededSizes } from './parts.ts';
import { isFormula, shapeIssues } from './validate-shape.ts';

function partIssues(p: PartDef, path: string, roles: readonly string[]): FormulaIssue[] {
  const out: FormulaIssue[] = [];
  if (!p.id) out.push({ path: `${path}.id`, message: 'díl potřebuje id' });
  if (!roles.includes(p.role) && p.role !== CUT_ROLE) {
    const known = [...roles, CUT_ROLE];
    out.push({ path: `${path}.role`, message: `neznámá role „${p.role}“${didYouMean(p.role, known)}` });
  }
  const shape = shapeIssues(p, path);
  out.push(...shape);
  // Neúplný tvar rozměry nepotřebuje znát; díl ze sítě (přechod, rotace) je nemá ani s chybou.
  const loose = shape.length && !MESH_SHAPE_KINDS.includes(p.shape?.kind);
  const need: readonly string[] = loose ? ['dx', 'dy', 'dz'] : neededSizes(p);
  for (const k of ['x', 'y', 'z', 'dx', 'dy', 'dz'] as const)
    if ((k.length === 1 || need.includes(k) || p[k] !== undefined) && !isFormula(p[k]))
      out.push({ path: `${path}.${k}`, message: 'chybí vzorec nebo číslo' });
  if (p.mirror !== undefined && p.mirror !== 'x' && p.mirror !== 'y')
    out.push({ path: `${path}.mirror`, message: 'zrcadlení je „x“ nebo „y“' });
  if (p.repeat && !isFormula(p.repeat.count))
    out.push({ path: `${path}.repeat.count`, message: 'chybí počet kopií' });
  return out;
}

/** Úchytka čela (KOV, Rozhodl Code KOV 2): jediné uložení `front` a funkce kování. */
function frontIssues(d: CustomTemplateDef, mounts: readonly string[]): FormulaIssue[] {
  if (!mounts.includes('front')) return [];
  const out: FormulaIssue[] = [];
  if (mounts.length > 1)
    out.push({ path: 'mounts', message: 'úchytka čela má jen uložení „front“ – ostatní uložení odeber' });
  if (d.function !== 'hardware')
    out.push({ path: 'function', message: 'úchytka čela (uložení „front“) má funkci „hardware“ (kování)' });
  // Úchytku čela kreslí skříň z konvexních těles (cabinet/handle-custom.ts), síť neumí.
  (d.parts ?? []).forEach((p, i) => {
    if (MESH_SHAPE_KINDS.includes(p.shape?.kind))
      out.push({
        path: `parts[${i}].shape.kind`,
        message:
          'úchytka čela zatím rotaci a trubku neumí (ani přechod) – použij válec nebo profil po dráze (pathProfile)',
      });
  });
  return out;
}

function headIssues(d: CustomTemplateDef): FormulaIssue[] {
  const out: FormulaIssue[] = [];
  if (!d.name?.trim()) out.push({ path: 'name', message: 'šablona potřebuje název' });
  if (!d.markPrefix?.trim())
    out.push({ path: 'markPrefix', message: 'šablona potřebuje předponu označení (ST)' });
  if (d.function !== undefined && !ITEM_FUNCTIONS.includes(d.function))
    out.push({ path: 'function', message: `neznámá funkce „${d.function}“ (${ITEM_FUNCTIONS.join(', ')})` });
  const mounts = d.mounts ?? [];
  if (d.mounts && !mounts.length) out.push({ path: 'mounts', message: 'aspoň jedno uložení' });
  mounts.forEach((m, i) => {
    if (!ITEM_MOUNT_KINDS.includes(m))
      out.push({ path: `mounts[${i}]`, message: `neznámé uložení „${m}“ (${ITEM_MOUNT_KINDS.join(', ')})` });
  });
  if (new Set(mounts).size !== mounts.length) out.push({ path: 'mounts', message: 'uložení se opakuje' });
  out.push(...frontIssues(d, mounts));
  return out;
}

/** Šablona bez dílu: uložit ji smí jen editor (rozpracovaná „Nová šablona“, PS6), kus z ní vložit nejde. */
export const NO_PARTS = 'šablona potřebuje aspoň jeden díl';

/** Chyby tvaru definice s cestou; prázdné = lze počítat. */
export function definitionIssues(d: CustomTemplateDef): FormulaIssue[] {
  const out = [...headIssues(d), ...validateParams(d.params ?? [])];
  const roles = (d.roles ?? []).map((r) => r.key);
  if (new Set(roles).size !== roles.length) out.push({ path: 'roles', message: 'klíč role se opakuje' });
  if (roles.includes(CUT_ROLE)) out.push({ path: 'roles', message: `„${CUT_ROLE}“ je vyhrazená role dílu` });
  const parts = d.parts ?? [];
  if (!parts.length) out.push({ path: 'parts', message: NO_PARTS });
  const ids = parts.map((p) => p.id);
  if (new Set(ids).size !== ids.length) out.push({ path: 'parts', message: 'id dílu se opakuje' });
  parts.forEach((p, i) => out.push(...partIssues(p, `parts[${i}]`, roles)));
  return out;
}
