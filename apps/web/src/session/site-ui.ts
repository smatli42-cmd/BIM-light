// Stav rozhraní situace (navrh-situace S1): vybraná parcela nebo podklad a otevřené okno. Parcely nejsou prvky podlaží,
// proto nejsou v registru druhů výběru; do modelu ani do Zpět tenhle stav nepatří.
import { planOf, type Id, type Model, type Sheet, type View } from '@bim-light/core';
import type { BackdropAdder } from '../ui/site/add.ts';
import type { BackdropCheck } from '../ui/site/check.ts';
import type { Session } from './session.ts';

export interface SiteUi {
  parcelId: Id | null;
  backdropId: string | null;
  /** Pohled, pod jehož mapou je tabulka pozemků. */
  tableOf: Id | null;
  adder: BackdropAdder | null;
  check: BackdropCheck | null;
}

const states = new WeakMap<Session, SiteUi>();

export function siteUi(s: Session): SiteUi {
  let u = states.get(s);
  if (!u) states.set(s, (u = { parcelId: null, backdropId: null, tableOf: null, adder: null, check: null }));
  return u;
}

/** Pohled Situace na výkrese; víc jich na jednom listu nebývá, platí první. */
export function sheetSiteView(m: Model, sh: Sheet): View | null {
  const views = sh.drawings.flatMap((d) => (d.source.kind === 'view' ? (m.views[d.source.id] ?? []) : []));
  return views.find((v) => v.kind === 'site') ?? null;
}

const SHEET_HINTS = {
  c1: 'Podklad se přepne bez nového stahování.',
  c2: 'Kresba je z katastrální mapy ve vektorech, tiskne se ostře.',
  c3: 'Legenda se mění podle zapnutých podkladů.',
} as const;

/** Nápověda ve spodní liště nad výkresem situace. */
export function siteSheetHint(m: Model, sh: Sheet | null): string | null {
  const v = sh && sheetSiteView(m, sh);
  const { preset } = planOf(v ?? {});
  if (!preset) return null;
  // Bez digitální mapy je na C.2 její obrázek.
  return preset === 'c2' && !m.site?.cadastre ? SHEET_HINTS.c3 : SHEET_HINTS[preset];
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
