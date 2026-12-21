// Co vytvoří Seskupit (navrh-skupina-sestava 3.1, Rozhodl Code 2 a 7): výběr jen z volného nábytku (skříně,
// stoly, volné desky, pracovní desky) = nábytková sestava, jinak skupina. Pracovní deska přibere své skříňky
// (E4f 3). Je-li ve výběru aspoň jedna sestava (dvě sestavy, sestava a volné skříně, sestava a stěna), vznikne
// skupina: sestavy do ní vejdou celé, volné skříně jako prvky (pokyn uživatele 2026-12-21). Sloučení sestav
// a přidání skříně do sestavy je v editoru nábytku (assembly.create / assembly.addMember).
import { nextFurnitureMark } from '../furniture/marks.ts';
import { assemblyContent, topGroupOf } from '../group/members.ts';
import { withWorktops } from '../group/worktops.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pieceAssembly } from './members.ts';
import type { FurnitureAssembly } from './types.ts';

export interface WholeKind {
  readonly kind: 'assembly' | 'group';
  /** Členové budoucí sestavy (skříně a stoly), u skupiny prázdné. */
  readonly memberIds: readonly Id[];
  readonly reason: string;
  /** Označení, které sestava dostane (A05); u skupiny chybí. */
  readonly mark?: string;
  /** Sestavy ve výběru (u skupiny do ní vejdou celé). */
  readonly assemblyIds?: readonly Id[];
}

const group = (reason: string, assemblyIds?: readonly Id[]): WholeKind => ({
  kind: 'group',
  memberIds: [],
  reason,
  ...(assemblyIds?.length && { assemblyIds }),
});

const marks = (list: readonly FurnitureAssembly[]) => list.map((a) => a.mark).join(', ');

/** „nábytková sestava A05 do ní půjde celá“ / „nábytkové sestavy A05, A06 do ní půjdou celé“. */
const whole = (list: readonly FurnitureAssembly[]) =>
  list.length > 1
    ? `nábytkové sestavy ${marks(list)} do ní půjdou celé`
    : `nábytková sestava ${marks(list)} do ní půjde celá`;

/** Výběr rozdělený na sestavy (v pořadí výběru), volné skříně a ostatní prvky. */
function split(m: Model, ids: readonly Id[]) {
  const expanded = ids.flatMap((id) => (m.furnitureAssemblies?.[id] ? assemblyContent(m, id) : [id]));
  const assemblies: FurnitureAssembly[] = [];
  const loose: Id[] = [];
  const other: Id[] = [];
  for (const id of withWorktops(m, expanded)) {
    const a = pieceAssembly(m, id);
    if (a) {
      if (!assemblies.includes(a)) assemblies.push(a);
    } else if (m.cabinets?.[id]) loose.push(id);
    else if (!m.worktops?.[id]) other.push(id);
  }
  return { all: expanded, assemblies, loose, other };
}

/**
 * Druh celku, který by Seskupit z výběru `ids` vytvořilo. `within` = skupina, uvnitř které se seskupuje (režim
 * úprav skupiny, převod skupiny na sestavu) – její prvky se berou jako volné.
 */
export function wholeKind(m: Model, ids: readonly Id[], within?: Id): WholeKind {
  const { all, assemblies, loose, other } = split(m, ids);
  if (!all.length) return group('Nic není vybráno');
  const aIds = assemblies.map((a) => a.id);
  const inside = all.find((id) => {
    const top = topGroupOf(m, id);
    return top && top !== within;
  });
  if (inside) return group('Výběr obsahuje skupinu – vznikne skupina (vnořená)', aIds);
  if (other.length)
    return group(
      assemblies.length
        ? `Výběr obsahuje i jiné prvky než nábytek – vznikne skupina, ${whole(assemblies)}`
        : 'Výběr obsahuje i jiné prvky než nábytek – vznikne skupina',
      aIds,
    );
  const cabs = [...assemblies.flatMap((a) => a.memberIds), ...loose];
  if (!cabs.length) return group('Pracovní deska bez skříněk – vznikne skupina');
  const storeys = new Set([
    ...cabs.map((id) => m.cabinets[id]?.storeyId),
    ...assemblies.map((a) => a.storeyId),
  ]);
  if (storeys.size > 1) return group('Nábytek je na víc podlažích – vznikne skupina', aIds);
  if (assemblies.length) {
    const more = loose.length ? `, volné skříně (${loose.length}) jako prvky` : '';
    return group(`Výběr obsahuje nábytkovou sestavu – vznikne skupina, ${whole(assemblies)}${more}`, aIds);
  }
  const mark = nextFurnitureMark(m, 'cabinet');
  return {
    kind: 'assembly',
    memberIds: cabs,
    mark,
    reason: `Jen volný nábytek (${cabs.length} kusů) – vznikne nábytková sestava ${mark}`,
  };
}
