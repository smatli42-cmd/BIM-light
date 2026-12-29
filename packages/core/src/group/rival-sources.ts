// Příkaz změnil obsah dvou a více propojených instancí téže skupiny naráz (08-4). Přenos zná jeden zdroj, změny
// ostatních by se tiše ztratily – tady se to pozná, o postupné provedení se stará in-turn.ts.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { recordOf, touchedByCommand } from './content.ts';
import { changeOf } from './follow.ts';
import { leafMembers, nestedGroups } from './members.ts';
import type { Group } from './types.ts';

/** Instance, kterou příkaz smazal i s celým obsahem: zanikne a typ se tím nemění, ostatním nemá co předat. */
const emptied = (raw: Model, id: Id) =>
  !raw.groups[id] || !leafMembers(raw, id).some((x) => recordOf(raw, x));

/**
 * Instance jednoho typu, jejichž obsah příkaz změnil (aspoň dvě), v pořadí vzniku; jinak null. `now` = model po
 * navázaných přepočtech. U vnořených skupin má přednost vnější: její obsah vnitřní zahrnuje.
 */
export function rivalSources(before: Model, raw: Model, now: Model): Group[] | null {
  const byType = new Map<Id, Group[]>();
  for (const g of Object.values(now.groups)) {
    const was = before.groups[g.id];
    if (!was || emptied(raw, g.id) || was.placement !== g.placement || was.typeId !== g.typeId) continue;
    byType.set(g.typeId, [...(byType.get(g.typeId) ?? []), g]);
  }
  let found: Group[] | null = null;
  for (const all of byType.values()) {
    if (all.length < 2) continue;
    const direct = all.filter((g) => touchedByCommand(before, raw, g.id));
    if (direct.length < 2) continue;
    const sources = direct.filter((g) => changeOf(before, now, g).kind === 'content');
    if (sources.length < 2) continue;
    const inner = found?.[0]?.id;
    if (!inner || sources.some((g) => nestedGroups(before, g.id).includes(inner))) found = sources;
  }
  return found;
}
