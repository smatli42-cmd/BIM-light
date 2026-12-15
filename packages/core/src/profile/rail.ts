// Profil šatní tyče (atyp A3a, navrh-atyp-nabytek-2 Rozhodl Code 15): tyč nese odkaz na profil projektu
// a kopii jména a obalového rozměru (základ 21). Úprava profilu kopii přepíše ve všech skříních (sync).
import type { HangerProfile } from '../cabinet/rails.ts';
import type { CabinetSpace, SpaceNode } from '../cabinet/types.ts';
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

/** Skříně s tyčí z profilu `id` (pro hlášku při mazání a dotaz profile.list › usedBy). */
export function profileUsers(m: Model, id: string): string[] {
  return Object.values(m.cabinets)
    .filter((c) => JSON.stringify(c.spaces).includes(`"profile":{"id":"${id}"`))
    .map((c) => c.id);
}

/** Model s kopií profilu přepsanou u všech tyčí, které na něj odkazují. */
export function syncRailProfiles(m: Model, p: ProfileDef): Model {
  const users = profileUsers(m, p.id);
  if (!users.length) return m;
  const copy = railProfileOf(p);
  const cabinets = { ...m.cabinets };
  for (const id of users) {
    const c = cabinets[id];
    if (!c?.spaces) continue;
    const spaces = mapSpaces(c.spaces, (sp) =>
      sp.rails?.some((r) => r.profile?.id === p.id)
        ? { ...sp, rails: sp.rails.map((r) => (r.profile?.id === p.id ? { ...r, profile: copy } : r)) }
        : sp,
    );
    cabinets[id] = { ...c, spaces };
  }
  return { ...m, cabinets };
}
