// Stav rozhraní situace (navrh-situace S1): vybraná parcela nebo podklad a otevřené okno. Parcely nejsou prvky podlaží,
// proto nejsou v registru druhů výběru; do modelu ani do Zpět tenhle stav nepatří.
import { planOf, type Id, type Model, type Sheet, type SiteUtility, type View } from '@bim-light/core';
import type { BackdropAdder } from '../ui/site/add.ts';
import type { BackdropCheck } from '../ui/site/check.ts';
import type { LimitsFinder } from '../ui/site/limits.ts';
import type { NetworkAsk } from '../ui/site/network-info.ts';
import type { Net } from '../ui/terrain/wizard-data.ts';
import type { Session } from './session.ts';

/** Co se kreslí: druh vedení a jestli je to přípojka, nebo přeložka. */
export type UtilityDraft = Pick<SiteUtility, 'kind' | 'purpose'>;

export interface SiteUi {
  parcelId: Id | null;
  backdropId: string | null;
  utilityId: Id | null;
  /** Druh, který se nakreslí příště. */
  next: UtilityDraft;
  /** Pohled, ve kterém se kreslí přípojka. */
  drawIn: Id | null;
  /** Pořadí kreslení: nové nezačíná rozkreslenou trasou z minula. */
  drawNo: number;
  /** Údaje o síti pod posledním klikem. */
  network: NetworkAsk | null;
  /** Síť pro dotaz na údaje; chybí = prohlížeč. */
  net?: Net;
  /** Pohled, pod jehož mapou je tabulka pozemků. */
  tableOf: Id | null;
  adder: BackdropAdder | null;
  check: BackdropCheck | null;
  /** Okno Ochrany a omezení v místě. */
  limits: LimitsFinder | null;
}

const empty = (): SiteUi => ({
  parcelId: null,
  backdropId: null,
  utilityId: null,
  next: { kind: 'water', purpose: 'connection' },
  drawIn: null,
  drawNo: 0,
  network: null,
  tableOf: null,
  adder: null,
  check: null,
  limits: null,
});

const states = new WeakMap<Session, SiteUi>();

export function siteUi(s: Session): SiteUi {
  let u = states.get(s);
  if (!u) states.set(s, (u = empty()));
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
  pick(s, { parcelId: id });
}

/** Vybraná přípojka; smazaná není vybraná. */
export const pickedUtility = (s: Session): SiteUtility | null => {
  const { utilityId } = siteUi(s);
  return (utilityId && s.model.site?.utilities?.find((u) => u.id === utilityId)) || null;
};

/** Kolik věcí je v situaci vybráno: číslo parcely, přípojka, nebo síť pod posledním klikem. */
export const sitePicks = (s: Session): number =>
  pickedParcel(s) || pickedUtility(s) || siteUi(s).network ? 1 : 0;

export function pickUtility(s: Session, id: Id) {
  pick(s, { utilityId: id });
}

/** Vybraná je jen jedna věc; údaje o síti patřily k minulému kliku. */
function pick(s: Session, what: Partial<SiteUi>) {
  Object.assign(siteUi(s), { parcelId: null, backdropId: null, utilityId: null, network: null, ...what });
  s.changed();
}

/** Zapne a vypne kreslení přípojky v pohledu. */
export function drawUtility(s: Session, viewId: Id | null) {
  pick(s, { drawIn: viewId, drawNo: siteUi(s).drawNo + 1 });
}

export function pickBackdrop(s: Session, id: string) {
  pick(s, { backdropId: id });
}
