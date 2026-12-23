// Vazby na smazanou střechu (RD-32): strop napojený na střechu a střecha napojená zlomem na jinou (vikýř)
// stojí dál samy, jen bez napojení – jinak by v projektu zůstal odkaz na prvek, který neexistuje.
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';

function unjoined(e: Element, gone: ReadonlySet<Id>): Element | null {
  if (gone.has(e.id)) return null;
  if (e.category === 'slab' && e.roofJoin && gone.has(e.roofJoin.roofId)) {
    const { roofJoin: _j, ...rest } = e;
    return rest;
  }
  if (e.category === 'roof' && e.joinRoof && gone.has(e.joinRoof.roofId)) {
    const { joinRoof: _j, ...rest } = e;
    return rest;
  }
  return null;
}

export function unjoinFromRoofs(model: Model, gone: ReadonlySet<Id>): Model {
  const next = Object.values(model.elements).flatMap((e) => unjoined(e, gone) ?? []);
  return next.length ? putElements(model, next) : model;
}
