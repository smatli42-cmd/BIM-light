// Kontrola definice vlastní šablony (navrh-p2b-sablony 6.1, PS2): tvar dat, míry, role, díly, funkce
// a uložení (J6). Výpočet při výchozích mírách dělá evaluate.ts; tady jen to, co se dá zjistit bez čísel.
import type { FormulaIssue } from './formula/ast.ts';
import { didYouMean } from './formula/names.ts';
import { validateParams } from './measures.ts';
import {
  CUT_ROLE,
  MESH_SHAPE_KINDS,
  VOID_ROLE,
  ITEM_FUNCTIONS,
  ITEM_MOUNT_KINDS,
  type CustomTemplateDef,
  type PartDef,
} from './custom-types.ts';
import { furniturePartIssues } from './furniture-part.ts';
import { joinRoot } from './join-parts.ts';
import { neededSizes } from './parts.ts';
import { isFormula, shapeIssues } from './validate-shape.ts';
import { trimTargetIssues } from './validate-trim.ts';
import { seatingIssues } from './seating.ts';

function partIssues(p: PartDef, path: string, roles: readonly string[]): FormulaIssue[] {
  const out: FormulaIssue[] = [];
  if (!p.id) out.push({ path: `${path}.id`, message: 'díl potřebuje id' });
  if (!roles.includes(p.role) && p.role !== CUT_ROLE && p.role !== VOID_ROLE) {
    const known = [...roles, CUT_ROLE, VOID_ROLE];
    out.push({ path: `${path}.role`, message: `neznámá role „${p.role}“${didYouMean(p.role, known)}` });
  }
  const shape = shapeIssues(p, path, roles);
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

/** Odečítaný díl: `from` jen u role „odečíst“, jména dílů s tělesem. */
function voidIssues(p: PartDef, path: string, parts: readonly PartDef[]): FormulaIssue[] {
  if (p.from === undefined) return [];
  const at = `${path}.from`;
  if (p.role !== VOID_ROLE) return [{ path: at, message: `pole from má jen díl role „${VOID_ROLE}“` }];
  if (!Array.isArray(p.from) || !p.from.length)
    return [{ path: at, message: 'from je seznam id dílů; bez něj se odečte ze všech, kterých se dotýká' }];
  const known = parts.filter((q) => q.role !== VOID_ROLE && q.role !== CUT_ROLE).map((q) => q.id);
  return p.from.flatMap((id, i) =>
    known.includes(id)
      ? []
      : [
          {
            path: `${at}[${i}]`,
            message: `díl „${id}“ s tělesem v šabloně není${didYouMean(String(id), known)}`,
          },
        ],
  );
}

/** Sloučení dílů: cílový díl s tělesem, bez kruhu a jen tvary, které sloučit jde. */
function joinIssues(p: PartDef, path: string, parts: readonly PartDef[]): FormulaIssue[] {
  if (p.join === undefined) return [];
  const at = `${path}.join`;
  const { to, radius } = (p.join ?? {}) as Partial<NonNullable<PartDef['join']>>;
  if (!isFormula(radius)) return [{ path: `${at}.radius`, message: 'chybí poloměr spoje (0 = ostrý spoj)' }];
  if (p.role === CUT_ROLE || p.role === VOID_ROLE)
    return [{ path: at, message: `díl role „${p.role}“ sloučit nejde – slučují se jen díly s tělesem` }];
  const known = parts.filter((q) => q !== p && q.role !== VOID_ROLE && q.role !== CUT_ROLE).map((q) => q.id);
  const target = parts.find((q) => q.id === to);
  if (!target || !known.includes(target.id))
    return [
      { path: `${at}.to`, message: `díl „${to}“ s tělesem v šabloně není${didYouMean(String(to), known)}` },
    ];
  if (joinRoot(parts, p.id) === p.id || joinLoops(parts, p.id))
    return [
      {
        path: `${at}.to`,
        message: `díly se slučují do kruhu (${p.id} → ${to} → …) – jeden z nich join mít nesmí`,
      },
    ];
  const odd = [p, target].find(
    (q) =>
      q.shape?.kind === 'cushion' || q.shape?.kind === 'trim' || (q.shape?.kind === 'loft' && q.shape.shell),
  );
  const kind = odd?.shape?.kind;
  const what =
    kind === 'cushion' ? 'čalounění (cushion)' : kind === 'trim' ? 'lem (trim)' : 'skořepinu (shell)';
  return odd ? [{ path: at, message: `díl ${odd.id}: ${what} sloučit nejde` }] : [];
}

/** Vede řetěz slučování zpátky na díl, kterým už prošel? */
function joinLoops(parts: readonly PartDef[], id: string): boolean {
  const seen = new Set<string>();
  for (let p = parts.find((q) => q.id === id); p?.join; p = parts.find((q) => q.id === p?.join?.to)) {
    if (seen.has(p.id)) return true;
    seen.add(p.id);
  }
  return false;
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
  out.push(...furniturePartIssues(d), ...seatingIssues(d));
  return out;
}

/** Šablona bez dílu: uložit ji smí jen editor (rozpracovaná „Nová šablona“, PS6), kus z ní vložit nejde. */
export const NO_PARTS = 'šablona potřebuje aspoň jeden díl';

/** Chyby tvaru definice s cestou; prázdné = lze počítat. */
export function definitionIssues(d: CustomTemplateDef): FormulaIssue[] {
  const out = [...headIssues(d), ...validateParams(d.params ?? [])];
  const roles = (d.roles ?? []).map((r) => r.key);
  if (new Set(roles).size !== roles.length) out.push({ path: 'roles', message: 'klíč role se opakuje' });
  for (const own of [CUT_ROLE, VOID_ROLE])
    if (roles.includes(own)) out.push({ path: 'roles', message: `„${own}“ je vyhrazená role dílu` });
  const parts = d.parts ?? [];
  if (!parts.length) out.push({ path: 'parts', message: NO_PARTS });
  const ids = parts.map((p) => p.id);
  if (new Set(ids).size !== ids.length) out.push({ path: 'parts', message: 'id dílu se opakuje' });
  parts.forEach((p, i) =>
    out.push(
      ...partIssues(p, `parts[${i}]`, roles),
      ...voidIssues(p, `parts[${i}]`, parts),
      ...joinIssues(p, `parts[${i}]`, parts),
      ...trimTargetIssues(p, `parts[${i}]`, parts),
    ),
  );
  return out;
}
