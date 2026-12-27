// Skupiny prvků v Obsahu › Projekt (skupiny-rozbor 15, Revit Prohlížeč projektu → Skupiny): typy skupin s počtem
// instancí. Klik vybere všechny instance, Vložit spustí kopii první instance (umístění klikem, jako přetažení
// z prohlížeče), přejmenovat jde v info boxu. Nepoužitý typ zmizí sám (typ bez instancí se nedrží).
import { instancesOf, leafMembers, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { selectIds } from '../../session/groups.ts';

/** Vybere všechny instance typu skupiny. */
export function selectGroupType(s: Session, typeId: Id) {
  selectIds(
    s,
    instancesOf(s.model, typeId).flatMap((g) => leafMembers(s.model, g.id)),
  );
  s.changed();
}

/** Kopie první instance visí na kurzoru, vloží ji klik. */
export function placeGroupType(s: Session, typeId: Id) {
  const first = instancesOf(s.model, typeId)[0];
  if (!first) return;
  selectIds(s, leafMembers(s.model, first.id));
  s.setTool('copy');
}
