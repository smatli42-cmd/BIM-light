// Díly role „odečíst“ (STAV-tvary-3d O, jako Void v Revitu nebo CUTFORM v GDL): vyříznou se z dílů, kterých se dotýkají,
// nebo jen z dílů v `from`. Výsledek je síť; odečítaný díl zůstane mezi tělesy jen pro editor.
import {
  meshProblem,
  pointsBox,
  solidKernel,
  subtractMeshes,
  type SolidKernel,
  type TriMesh,
} from '../mesh/index.ts';
import type { PartDef } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { partMeshes } from './part-mesh.ts';
import type { PartSolid } from './parts.ts';

/** Upozornění, když knihovna ještě není načtená (nebo se načíst nepodařila). */
export const NO_KERNEL = 'odečítání těles se ještě nenačetlo – díly jsou zatím bez výřezů';

export interface Subtracted {
  readonly solids: readonly PartSolid[];
  readonly issues: readonly FormulaIssue[];
  readonly notes: readonly string[];
}

const overlaps = (a: PartSolid, b: PartSolid) =>
  a.x < b.x + b.dx &&
  b.x < a.x + a.dx &&
  a.y < b.y + b.dy &&
  b.y < a.y + a.dy &&
  a.z < b.z + b.dz &&
  b.z < a.z + a.dz;

/** Hotový díl síť dutiny nenese: do výpočtu pro AI ani do kusu nepatří. */
export function withoutCavity(s: PartSolid): PartSolid {
  const { cavity: _, fillet: _f, ...rest } = s;
  return s.cavity || s.fillet !== undefined ? rest : s;
}

/** Díl s tvarem ze sítě místo hranolů. */
function meshed(s: PartSolid, mesh: TriMesh): PartSolid {
  const { pieces: _p, outline: _o, cavity: _c, ...rest } = s;
  return { ...rest, r: 0, ...pointsBox(mesh.points), mesh };
}

/** Těleso k odečtení a díl, ze kterého je (null = dutina skořepiny). */
interface Tool {
  readonly mesh: TriMesh;
  readonly part: string | null;
}

/** Dutina skořepiny jako těleso; text = chyba. */
function cavityOf(s: PartSolid, kernel: SolidKernel): readonly Tool[] | string {
  if (!s.cavity) return [];
  const { inset, keep } = s.cavity;
  const mesh = keep ? subtractMeshes(kernel, [inset], [keep]).mesh : inset;
  return mesh
    ? [{ mesh, part: null }]
    : 'mezi stěnou skořepiny a prohlubní nezbylo místo – zmenši tloušťku (wall)';
}

/** Díl po odečtení; text = chyba. */
function carve(
  s: PartSolid,
  voids: readonly Tool[],
  kernel: SolidKernel,
  touched: Set<string>,
): PartSolid | string {
  const cavity = cavityOf(s, kernel);
  if (typeof cavity === 'string') return cavity;
  const tools = [...cavity, ...voids];
  const r = subtractMeshes(
    kernel,
    partMeshes(s),
    tools.map((x) => x.mesh),
  );
  for (const i of r.touched) touched.add(tools[i]?.part ?? '');
  if (!r.mesh) return 'po odečtení z dílu nic nezbylo';
  const done = meshProblem(r.mesh) ?? meshed(s, s.mesh?.folds ? { ...r.mesh, folds: true } : r.mesh);
  if (!s.cavity || typeof done === 'string') return done;
  const full = partMeshes(s);
  const skin = voids.length
    ? subtractMeshes(
        kernel,
        full,
        voids.map((x) => x.mesh),
      ).mesh
    : full[0];
  return skin ? { ...done, skin } : done;
}

/** Odečte dutiny skořepin a díly role „odečíst“. */
export function subtractParts(parts: readonly PartDef[], solids: readonly PartSolid[]): Subtracted {
  const voids = solids.filter((s) => s.void);
  if (!voids.length && !solids.some((s) => s.cavity)) return { solids, issues: [], notes: [] };
  const kernel = solidKernel();
  if (!kernel) return { solids: solids.map(withoutCavity), issues: [], notes: [NO_KERNEL] };
  const def = (id: string) => parts.findIndex((p) => p.id === id);
  const tools = new Map(voids.map((v) => [v, partMeshes(v).map((mesh) => ({ mesh, part: v.part }))]));
  const touched = new Set<string>();
  const issues: FormulaIssue[] = [];
  const out = solids.map((s) => {
    if (s.cut) return s;
    const own = voids.filter((v) => (parts[def(v.part)]?.from?.includes(s.part) ?? true) && overlaps(s, v));
    if (!own.length && !s.cavity) return s;
    const path = s.cavity?.path ?? `parts[${def(s.part)}]`;
    const names = [...new Set(own.map((v) => v.name || v.part))].join(', ');
    // Zátka ve výpusti by zmizela celá – otvor patří jen dílu pod ní.
    const after = names
      ? ` (odečítá se ${names}; má-li se vyříznout jen z některých dílů, vypiš je v poli from)`
      : '';
    try {
      const done = carve(
        s,
        own.flatMap((v) => tools.get(v) ?? []),
        kernel,
        touched,
      );
      if (typeof done !== 'string') return done;
      issues.push({ path, message: done + after });
    } catch {
      issues.push({
        path,
        message: `odečtení se nepovedlo – povrch některého tělesa protíná sám sebe${after}`,
      });
    }
    return withoutCavity(s);
  });
  const idle = parts.filter((p) => voids.some((v) => v.part === p.id) && !touched.has(p.id));
  const notes = issues.length
    ? []
    : idle.map((p) => `díl ${p.id} (${p.name}) se odečítá, ale žádného dílu se nedotýká`);
  return { solids: out, issues, notes };
}
