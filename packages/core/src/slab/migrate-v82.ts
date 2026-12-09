// Migrace projektu 82 → 83 (návrh deska-sleduje-stěny 3.4, Rozhodl Code 9): vazba desky po hranách.
// Data (zmrazený tvar verze 82): vazba na místnost bez zámku zůstane; vazba „podle stěn“ i zamčené vazby
// (pravidlo 2026-11-27 „ruční úprava = zámek“, které uživatel 2026-12-09 zrušil) se odstraní. Hrany takových
// desek nemají `edges` a po načtení je naváže dotyk se stěnami (`linkLegacySlabs`, už nad hotovým modelem –
// geometrie stěn se v migraci dat nepočítá). Tvar žádné desky se nemění, ukládají se jen vztahy.
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { relinkByContact } from './contact-edges.ts';
import { allSlabs } from './queries.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function slab82(el: Obj): Obj {
  const { link, edges: _e, ...rest } = el;
  const keep =
    isObj(link) && link['kind'] === 'room' && link['locked'] !== true && typeof link['roomId'] === 'string';
  return keep ? { ...rest, link: { kind: 'room', roomId: link['roomId'] } } : rest;
}

export function projectV82toV83(data: Obj): Obj {
  const elements = data['elements'];
  if (!isObj(elements)) return data;
  const out = Object.fromEntries(
    Object.entries(elements).map(([id, el]) => [
      id,
      isObj(el) && el['category'] === 'slab' ? slab82(el) : el,
    ]),
  );
  return { ...data, elements: out };
}

/**
 * Po načtení: desky bez hran (ze starší verze) a bez vazby na místnost se navážou podle dotyku se stěnami.
 * Obrys zůstane, jak je; deska, kterou nejde zpracovat, zůstane beze změny (načtení nesmí spadnout, základ 35).
 */
export function linkLegacySlabs(model: Model): Model {
  const legacy = allSlabs(model).filter((s) => !s.link && !s.edges);
  if (!legacy.length) return model;
  const linked = legacy.flatMap((s) => {
    try {
      return [relinkByContact(model, s, [])];
    } catch {
      return [];
    }
  });
  return putElements(model, linked);
}
