// Díly sloučené do jednoho tělesa se zaobleným spojem (STAV-tvary-3d J, jako Combine › Join a Fillet ve Fusion): díl
// s `join` splyne s dílem, na který ukazuje, a převezme jeho roli. Kopie a zrcadlení se rozdělí podle toho, co se dotýká.

import {
  blendMeshes,
  meshProblem,
  pointsBox,
  solidKernel,
  subtractMeshes,
  type Blend,
  type SolidKernel,
  type TriMesh,
} from '../mesh/index.ts';
import type { PartDef } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { partMeshes } from './part-mesh.ts';
import type { PartSolid } from './parts.ts';

/** Upozornění, když knihovna ještě není načtená (nebo se načíst nepodařila). */
export const NO_JOIN = 'slučování těles se ještě nenačetlo – díly jsou zatím zvlášť';

const EMPTY: TriMesh = { points: [], triangles: [], edges: [] };

export interface Joined {
  readonly solids: readonly PartSolid[];
  readonly issues: readonly FormulaIssue[];
  readonly notes: readonly string[];
}

/** Díl, do kterého se `id` sloučí (přes řetěz až na konec); `shown` přeskočí díly, které se nezobrazují. */
export function joinRoot(parts: readonly PartDef[], id: string, shown?: ReadonlySet<string>): string {
  let root = id;
  const seen = new Set<string>();
  for (let p = parts.find((x) => x.id === id); p?.join && !seen.has(p.id);) {
    seen.add(p.id);
    const { to } = p.join;
    if (!shown || shown.has(to)) root = to;
    p = parts.find((x) => x.id === to);
  }
  return root;
}

/** Těleso, ve kterém zobrazený díl po sloučení je; skrytý díl zůstává sám sebou a nic nezastupuje. */
export const shownRoot = (parts: readonly PartDef[], id: string, shown: ReadonlySet<string>): string =>
  shown.has(id) ? joinRoot(parts, id, shown) : id;

/** Skupina dílů jednoho výsledného tělesa. */
interface Group {
  readonly root: string;
  readonly solids: readonly PartSolid[];
}

/** Hotové sloučení, nebo dvojice těles, kterým se poloměr nevešel. */
function blendGroup(kernel: SolidKernel, g: Group, meshes: readonly TriMesh[], scale: Scale): Blend {
  const own = (s: PartSolid) =>
    s.part === g.root ? null : (s.fillet ?? 0) * (s.part === scale.part ? scale.k : 1);
  // Spoj s cílovým dílem má poloměr připojeného, dva připojené díly menší z obou.
  return blendMeshes(kernel, meshes, (i, j) => {
    const radii = [g.solids[i], g.solids[j]].flatMap((s) => (s ? (own(s) ?? []) : []));
    return radii.length ? Math.min(...radii) : 0;
  });
}
interface Scale {
  readonly part?: string;
  readonly k: number;
}

/** Kterému dílu poloměr zmenšit: z dvojice ten s menším poloměrem. */
function tightPart(g: Group, [i, j]: readonly [number, number]): PartSolid | undefined {
  const both = [g.solids[i], g.solids[j]].filter((s) => s && s.part !== g.root) as PartSolid[];
  return both.sort((a, b) => (a.fillet ?? 0) - (b.fillet ?? 0))[0];
}

/** Největší poloměr dílu, který se do spojů vejde (půlením); 0 = žádný. */
function widest(kernel: SolidKernel, g: Group, meshes: readonly TriMesh[], s: PartSolid): number {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 6; i++) {
    const k = (lo + hi) / 2;
    const fits = !blendGroup(kernel, g, meshes, { part: s.part, k }).tight.some(
      (pair) => tightPart(g, pair)?.part === s.part,
    );
    if (fits) lo = k;
    else hi = k;
  }
  return Math.floor(lo * (s.fillet ?? 0));
}

function tightIssue(
  kernel: SolidKernel,
  g: Group,
  meshes: readonly TriMesh[],
  pair: readonly [number, number],
  parts: readonly PartDef[],
): FormulaIssue {
  const s = tightPart(g, pair) ?? (g.solids[0] as PartSolid);
  const other = g.solids[pair[0]] === s ? g.solids[pair[1]] : g.solids[pair[0]];
  const most = widest(kernel, g, meshes, s);
  const hint = most > 0 ? `nejvýš asi ${most} mm` : 'zkus jinou polohu dílu nebo poloměr 0';
  return {
    path: `parts[${parts.findIndex((p) => p.id === s.part)}].join.radius`,
    message: `poloměr ${Math.round(s.fillet ?? 0)} mm se do spoje s dílem ${other?.part ?? g.root} nevejde – ${hint}`,
  };
}

/** Těleso sloučené skupiny po souvislých kusech; chyba s cestou. */
function joinGroup(kernel: SolidKernel, g: Group, parts: readonly PartDef[]): PartSolid[] | FormulaIssue {
  const at = (id: string) => `parts[${parts.findIndex((p) => p.id === id)}]`;
  // Obrys složený z víc hranolů je pro spoj jedno těleso.
  const meshes = g.solids.map((s) => {
    const own = partMeshes(s);
    return own.length === 1 ? (own[0] as TriMesh) : (subtractMeshes(kernel, own, []).mesh ?? EMPTY);
  });
  const b = blendGroup(kernel, g, meshes, { k: 1 });
  const alone = b.pieces.find((p) => !p.from.some((i) => g.solids[i]?.part === g.root))?.from;
  if (alone) {
    const id = g.solids[alone[0] ?? 0]?.part ?? '';
    const to = parts.find((p) => p.id === id)?.join?.to ?? g.root;
    return {
      path: `${at(id)}.join`,
      message: `díl ${id} se dílu ${to} nedotýká – posuň ho tak, aby do něj zasahoval, nebo join vynech`,
    };
  }
  if (b.tight[0]) return tightIssue(kernel, g, meshes, b.tight[0], parts);
  const problem = b.pieces.map((p) => meshProblem(p.mesh)).find((p) => p);
  if (problem) return { path: `${at(g.root)}.shape`, message: `po sloučení ${problem}` };
  const base = g.solids.find((s) => s.part === g.root) as PartSolid;
  const { pieces: _p, outline: _o, fillet: _f, ...rest } = base;
  return b.pieces.map(({ mesh }) => ({
    ...rest,
    r: 0,
    ...pointsBox(mesh.points),
    mesh: { ...mesh, folds: true },
  }));
}

/** Sloučí díly s `join`; ostatní nechá beze změny. */
export function joinParts(parts: readonly PartDef[], solids: readonly PartSolid[]): Joined {
  if (!solids.some((s) => s.fillet !== undefined)) return { solids, issues: [], notes: [] };
  const plain = solids.map(withoutFillet);
  const kernel = solidKernel();
  if (!kernel) return { solids: plain, issues: [], notes: [NO_JOIN] };
  const shown = new Set(solids.map((s) => s.part));
  const groups = new Map<string, PartSolid[]>();
  const notes = new Set<string>();
  for (const s of solids) {
    const root = joinRoot(parts, s.part, shown);
    if (s.fillet !== undefined && root === s.part)
      notes.add(`díl ${s.part} zůstává zvlášť – díl, se kterým se má sloučit, se nezobrazuje`);
    groups.set(root, [...(groups.get(root) ?? []), s]);
  }
  const issues: FormulaIssue[] = [];
  const done = new Map<string, readonly PartSolid[]>();
  for (const [root, own] of groups) {
    if (own.every((s) => s.part === root)) continue;
    try {
      const r = joinGroup(kernel, { root, solids: own }, parts);
      if (Array.isArray(r)) done.set(root, r);
      else issues.push(r);
    } catch {
      const k = parts.findIndex((p) => p.id === own.find((s) => s.part !== root)?.part);
      issues.push({
        path: `parts[${k}].join`,
        message: 'sloučení se nepovedlo – povrch některého dílu protíná sám sebe',
      });
    }
  }
  const placed = new Set<string>();
  const out = solids.flatMap((s, i) => {
    const root = joinRoot(parts, s.part, shown);
    const merged = done.get(root);
    if (!merged) return [plain[i] as PartSolid];
    if (s.part !== root || placed.has(root)) return [];
    placed.add(root);
    return merged;
  });
  return { solids: out, issues, notes: [...notes] };
}

/** Hotový díl poloměr spoje nenese. */
export function withoutFillet(s: PartSolid): PartSolid {
  const { fillet: _, ...rest } = s;
  return s.fillet === undefined ? s : rest;
}
