// Profil šatní tyče (atyp A3a, navrh-atyp-nabytek-2 Rozhodl Code 15): tyč nese odkaz na profil projektu
// a kopii jména a obalového rozměru (základ 21). Úprava profilu kopii přepíše ve skříních i typech skříní.
// Profily hran a profilové dílce (A3b) odkazují na profil přímo (tvar se čte živě); smazat používaný nejde.
import type { HangerProfile } from '../cabinet/rails.ts';
import { tableProfiles } from '../cabinet/table.ts';
import type { Cabinet, CabinetSpace, SpaceNode } from '../cabinet/types.ts';
import { templateProfileIds } from '../item-template/profiles-used.ts';
import type { Model } from '../model/types.ts';
import { profileSize } from './profile.ts';
import type { ProfileDef } from './types.ts';

/** Strom přihrádek s polem upraveným funkcí `f`. */
const mapSpaces = (n: SpaceNode, f: (sp: CabinetSpace) => CabinetSpace): SpaceNode =>
  n.kind === 'panel' ? f(n) : { ...n, children: n.children.map((x) => mapSpaces(x, f)) };

export function railProfileOf(p: ProfileDef): HangerProfile {
  const z = profileSize(p);
  return { id: p.id, name: p.name, width: z.width, height: z.height };
}

const usesProfile = (spaces: SpaceNode | undefined, id: string): boolean => {
  if (!spaces) return false;
  if (spaces.kind === 'panel') return !!spaces.rails?.some((r) => r.profile?.id === id);
  return spaces.children.some((x) => usesProfile(x, id));
};

/** Tělo skříně používá profil: tyč, profil hrany dílce, profilový dílec (A3b) nebo lamely (A3d). */
const bodyUses = (
  b: Pick<Cabinet, 'spaces' | 'boards' | 'profileParts' | 'slatClads' | 'table'>,
  id: string,
): boolean =>
  usesProfile(b.spaces, id) ||
  b.boards.some((x) => Object.values(x.edgeProfiles ?? {}).includes(id)) ||
  !!b.profileParts?.some((x) => x.profileId === id) ||
  tableProfiles(b.table).includes(id) ||
  !!b.slatClads?.some((x) => x.profileId === id);

/** Skříně, typy skříní, styly čel (A3c) druhy hran podhledů a vlastní šablony předmětů (PS8), které profil `id` používají (hláška při mazání, dotaz profile.list › usedBy). */
export function profileUsers(m: Model, id: string): string[] {
  return [
    ...Object.values(m.cabinets).filter((c) => bodyUses(c, id)),
    ...Object.values(m.cabinetTypes).filter((t) => bodyUses(t.body, id)),
    ...Object.values(m.frontStyles).filter((s) => s.kind === 'frame' && s.profileId === id),
    ...Object.values(m.ceilingEdgeTypes).filter((t) => t.profileId === id),
    ...Object.values(m.itemTemplates).filter((t) => templateProfileIds(t).includes(id)),
  ].map((c) => c.id);
}

/** Strom přihrádek s kopií profilu `p` u tyčí, které na něj odkazují. */
function syncSpaces(n: SpaceNode, p: ProfileDef, copy: HangerProfile): SpaceNode {
  return mapSpaces(n, (sp) =>
    sp.rails?.some((r) => r.profile?.id === p.id)
      ? { ...sp, rails: sp.rails.map((r) => (r.profile?.id === p.id ? { ...r, profile: copy } : r)) }
      : sp,
  );
}

/** Model s kopií profilu přepsanou u všech tyčí skříní i typů skříní, které na něj odkazují. */
export function syncRailProfiles(m: Model, p: ProfileDef): Model {
  const copy = railProfileOf(p);
  const cabinets = { ...m.cabinets };
  const cabinetTypes = { ...m.cabinetTypes };
  let changed = false;
  for (const c of Object.values(m.cabinets))
    if (c.spaces && usesProfile(c.spaces, p.id)) {
      cabinets[c.id] = { ...c, spaces: syncSpaces(c.spaces, p, copy) };
      changed = true;
    }
  for (const t of Object.values(m.cabinetTypes))
    if (t.body.spaces && usesProfile(t.body.spaces, p.id)) {
      cabinetTypes[t.id] = { ...t, body: { ...t.body, spaces: syncSpaces(t.body.spaces, p, copy) } };
      changed = true;
    }
  return changed ? { ...m, cabinets, cabinetTypes } : m;
}
