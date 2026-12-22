// Díly role „odečíst“ (STAV-tvary-3d O, jako Void v Revitu nebo CUTFORM v GDL): vyříznou se z dílů, kterých se dotýkají,
// nebo jen z dílů v `from`. Výsledek je síť; odečítaný díl zůstane mezi tělesy jen pro editor.
import { meshProblem, pointsBox, solidKernel, subtractMeshes, type TriMesh } from '../mesh/index.ts';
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

/** Díl s tvarem ze sítě místo hranolů. */
function meshed(s: PartSolid, mesh: TriMesh): PartSolid {
  const { pieces: _p, outline: _o, ...rest } = s;
  return { ...rest, r: 0, ...pointsBox(mesh.points), mesh };
}

export function subtractParts(parts: readonly PartDef[], solids: readonly PartSolid[]): Subtracted {
  const voids = solids.filter((s) => s.void);
  if (!voids.length) return { solids, issues: [], notes: [] };
  const kernel = solidKernel();
  if (!kernel) return { solids, issues: [], notes: [NO_KERNEL] };
  const def = (id: string) => parts.findIndex((p) => p.id === id);
  const from = new Map(voids.map((v) => [v, parts[def(v.part)]?.from]));
  const meshes = new Map(voids.map((v) => [v, partMeshes(v)]));
  const touched = new Set<string>();
  const issues: FormulaIssue[] = [];
  const cut = (s: PartSolid): PartSolid => {
    const own = s.cut ? [] : voids.filter((v) => (from.get(v)?.includes(s.part) ?? true) && overlaps(s, v));
    if (!own.length) return s;
    const subs = own.flatMap((v) => (meshes.get(v) ?? []).map((mesh) => ({ mesh, part: v.part })));
    const path = `parts[${def(s.part)}]`;
    const names = [...new Set(own.map((v) => v.name || v.part))].join(', ');
    try {
      const r = subtractMeshes(
        kernel,
        partMeshes(s),
        subs.map((x) => x.mesh),
      );
      for (const i of r.touched) touched.add(subs[i]?.part ?? '');
      const problem = r.mesh ? meshProblem(r.mesh) : `po odečtení (${names}) z dílu nic nezbylo`;
      if (problem) issues.push({ path, message: problem });
      return r.mesh && !problem ? meshed(s, r.mesh) : s;
    } catch {
      issues.push({
        path,
        message: `odečtení (${names}) se nepovedlo – povrch některého dílu protíná sám sebe`,
      });
      return s;
    }
  };
  const out = solids.map(cut);
  const idle = parts.filter((p) => voids.some((v) => v.part === p.id) && !touched.has(p.id));
  const notes = issues.length
    ? []
    : idle.map((p) => `díl ${p.id} (${p.name}) se odečítá, ale žádného dílu se nedotýká`);
  return { solids: out, issues, notes };
}
