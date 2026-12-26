// Rozsah „Použít na“ u Vzhledu čel a Úchytek (docs/maketa-menu-nabytku.md 5): všechna čela, jen vybrané, celá sestava.
// Výchozí podle výběru: vybraná přihrádka nebo čelo = jen vybrané, jinak všechna. Ruční volba platí do změny výběru.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

export type LookScope = 'all' | 'picked' | 'assembly';

/** Ruční volby podle editoru (skříň, sestava) s otiskem výběru, ke kterému patří. */
const chosen = new Map<Id, { readonly pick: string; readonly scope: LookScope }>();

/** Platný rozsah; `pick` = otisk výběru (prázdný = nic vybráno), `can` = co jde zvolit. */
export function lookScopeOf(id: Id, pick: string, can: readonly LookScope[]): LookScope {
  const own = chosen.get(id);
  if (own?.pick === pick && can.includes(own.scope)) return own.scope;
  return pick && can.includes('picked') ? 'picked' : (can.find((x) => x !== 'picked') ?? 'all');
}

export function setLookScope(s: Session, id: Id, pick: string, scope: LookScope) {
  chosen.set(id, { pick, scope });
  s.changed();
}
