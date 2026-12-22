// Společné pro „Vyčistit nepoužité typy“: co po úklidu zůstane.
import type { Id } from '../../ids/index.ts';
import { fail } from '../types.ts';

/** Používané typy; kdyby neměl zůstat žádný, první se nechá, aby bylo čím kreslit. */
export function keptTypes<T>(types: Readonly<Record<Id, T>>, held: (id: Id) => boolean): Record<Id, T> {
  const used = Object.entries(types).filter(([id]) => held(id));
  const rest = used.length ? used : Object.entries(types).slice(0, 1);
  if (rest.length === Object.keys(types).length) fail('invalid', 'Žádný nepoužitý typ ke smazání');
  return Object.fromEntries(rest);
}
