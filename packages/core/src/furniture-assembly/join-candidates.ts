// Co jde v editoru nábytku připojit k sestavě (pokyn uživatele 2026-12-21, navrh-skupina-sestava 3.6):
// volné skříně (Přidat skříň do sestavy › assembly.addMember) a jiné sestavy (Sloučit s jinou sestavou ›
// assembly.create). Jen na stejném podlaží a ve stejné skupině (nebo obě mimo skupiny) – jinak by je příkaz
// odmítl (commonGroup). Volná skříň pod deskou s dalšími skříněmi se nenabízí: deska by pak ležela přes
// sestavu a volné skříně (Rozhodl Code 9) – takovou řadu spoj Seskupit. Seřazeno od nejbližší.
import type { Cabinet } from '../cabinet/types.ts';
import { groupOf } from '../group/members.ts';
import type { Model } from '../model/types.ts';
import { allAssemblies, assemblyMembers, assemblyOfMember } from './members.ts';
import type { FurnitureAssembly } from './types.ts';

export interface JoinCandidates {
  /** Volné skříně (mimo sestavy, ne společné díly). */
  readonly cabinets: readonly Cabinet[];
  /** Ostatní sestavy, které jde sloučit s touto. */
  readonly assemblies: readonly FurnitureAssembly[];
}

/** Nejmenší vzdálenost bodu (střed polohy skříně) ke kusům sestavy. */
function distance(m: Model, a: FurnitureAssembly, c: Cabinet): number {
  const ds = assemblyMembers(m, a).map((o) =>
    Math.hypot(o.position.x - c.position.x, o.position.y - c.position.y),
  );
  return ds.length ? Math.min(...ds) : Infinity;
}

/** Skříň nese desku, pod kterou leží i jiné skříně. */
const sharesWorktop = (m: Model, id: string) =>
  Object.values(m.worktops ?? {}).some((w) => w.cabinetIds.includes(id) && w.cabinetIds.length > 1);

export function joinCandidates(m: Model, a: FurnitureAssembly): JoinCandidates {
  const group = groupOf(m, a.id);
  const same = (id: string, storeyId: string) => storeyId === a.storeyId && groupOf(m, id) === group;
  const cabinets = Object.values(m.cabinets ?? {})
    .filter(
      (c) => !c.shared && !assemblyOfMember(m, c.id) && !sharesWorktop(m, c.id) && same(c.id, c.storeyId),
    )
    .map((c) => ({ c, d: distance(m, a, c) }))
    .sort((p, q) => p.d - q.d)
    .map((p) => p.c);
  const first = assemblyMembers(m, a)[0];
  const assemblies = allAssemblies(m)
    .filter((o) => o.id !== a.id && same(o.id, o.storeyId))
    .map((o) => ({ o, d: first ? distance(m, o, first) : 0 }))
    .sort((p, q) => p.d - q.d)
    .map((p) => p.o);
  return { cabinets, assemblies };
}
