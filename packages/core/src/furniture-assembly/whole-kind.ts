// Co vytvoří Seskupit (navrh-skupina-sestava 3.1, Rozhodl Code 2): výběr jen z nábytku (skříně, stoly, volné
// desky, pracovní desky) = sestava, jinak skupina. Pracovní deska přibere své skříňky (E4f 3); deska sama
// členem sestavy není, jde se skříňkami. Nábytek, který už v sestavě je, sestavu nevytvoří (sloučení = S2).
import { nextFurnitureMark } from '../furniture/marks.ts';
import { withWorktops } from '../group/worktops.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { assemblyOfMember } from './members.ts';

export interface WholeKind {
  readonly kind: 'assembly' | 'group';
  /** Členové budoucí sestavy (skříně a stoly), u skupiny prázdné. */
  readonly memberIds: readonly Id[];
  readonly reason: string;
  /** Označení, které sestava dostane (A05); u skupiny chybí. */
  readonly mark?: string;
}

const group = (reason: string): WholeKind => ({ kind: 'group', memberIds: [], reason });

/** Druh celku, který by Seskupit z výběru `ids` vytvořilo. */
export function wholeKind(m: Model, ids: readonly Id[]): WholeKind {
  const all = withWorktops(m, ids);
  if (!all.length) return group('Nic není vybráno');
  const cabs: Id[] = [];
  for (const id of all) {
    if (m.worktops?.[id]) continue;
    const c = m.cabinets?.[id];
    if (!c) return group('Výběr obsahuje i jiné prvky než nábytek – vznikne skupina');
    const a = c.shared ? m.furnitureAssemblies?.[c.shared.assemblyId] : assemblyOfMember(m, id);
    if (a) return group(`Nábytek už je v sestavě ${a.mark} – sloučení sestav zatím nejde, vznikne skupina`);
    cabs.push(id);
  }
  if (!cabs.length) return group('Pracovní deska bez skříněk – vznikne skupina');
  const storeys = new Set(cabs.map((id) => m.cabinets[id]?.storeyId));
  if (storeys.size > 1) return group('Nábytek je na víc podlažích – vznikne skupina');
  const mark = nextFurnitureMark(m, 'cabinet');
  return {
    kind: 'assembly',
    memberIds: cabs,
    mark,
    reason: `Jen nábytek (${cabs.length} kusů) – vznikne sestava ${mark}`,
  };
}
