// Dotaz před smazáním řezu, výkazu, výkresu místnosti nebo 3D pohledu, který leží na výkresu: zůstane po něm prázdné
// místo „chybí pohled“ (návrh výkresových listů 3.4, stejně jako uložený pohled ve view-actions.ts).
import { sourceSheets, type Id } from '@bim-light/core';
import type { Session } from './session.ts';

interface Source {
  readonly kind: string;
  readonly id: Id;
  readonly name: string;
}

/** Smí se smazat? Co na žádném výkresu neleží, se neptá. */
export function mayDelete(
  s: Session,
  sources: readonly Source[],
  ask = (t: string) => window.confirm(t),
): boolean {
  const used = sources.filter((x) => sourceSheets(s.model, x.kind, x.id).length);
  if (!used.length) return true;
  const where = [...new Set(used.flatMap((x) => sourceSheets(s.model, x.kind, x.id)))].join(', ');
  const what = used.map((x) => `„${x.name}“`).join(', ');
  return ask(`Na výkresu ${where} je ${what}. Po smazání tam zůstane prázdné místo. Smazat?`);
}
