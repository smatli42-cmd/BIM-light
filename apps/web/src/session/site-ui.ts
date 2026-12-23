// Stav rozhraní situace (navrh-situace S1): vybraná parcela nebo podklad a otevřené okno. Parcely nejsou prvky podlaží,
// proto nejsou v registru druhů výběru; do modelu ani do Zpět tenhle stav nepatří.
import type { Id } from '@bim-light/core';
import type { BackdropAdder } from '../ui/site/add.ts';
import type { BackdropCheck } from '../ui/site/check.ts';
import type { Session } from './session.ts';

export interface SiteUi {
  parcelId: Id | null;
  backdropId: string | null;
  adder: BackdropAdder | null;
  check: BackdropCheck | null;
}

const states = new WeakMap<Session, SiteUi>();

export function siteUi(s: Session): SiteUi {
  let u = states.get(s);
  if (!u) states.set(s, (u = { parcelId: null, backdropId: null, adder: null, check: null }));
  return u;
}

/** Vybraná parcela; smazaná není vybraná. */
export const pickedParcel = (s: Session) => {
  const { parcelId } = siteUi(s);
  return (parcelId && s.model.site?.parcels.find((p) => p.id === parcelId)) || null;
};

export function pickParcel(s: Session, id: Id | null) {
  Object.assign(siteUi(s), { parcelId: id, backdropId: null });
  s.changed();
}

export function pickBackdrop(s: Session, id: string) {
  Object.assign(siteUi(s), { parcelId: null, backdropId: id });
  s.changed();
}
