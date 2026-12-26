// Nástroj „umístit rukou“ editoru skříně (docs/maketa-menu-nabytku.md 3.5, 5 a 6): panel nebo díl visí na kurzoru, klik
// ho přidělá na plochu nebo mezi dvě skříně. Stav drží vzor a míry toho, co je v ruce, zvolenou plochu (Deska
// a Strana v panelu), kurzor a psaná čísla; jen stav rozhraní, neukládá se. Výpočet místa a příkaz dělá
// interaction/item-placer.ts – stejně pro čelo, řez, půdorys, 3D i rozvinutou desku.
import {
  faceFrame,
  type BetweenPose,
  type BoardJob,
  type Face,
  type FaceSpot,
  type Id,
  type ItemParams,
  type RowGap,
} from '@bim-light/core';
import type { Session } from './session.ts';

/** Co je v ruce: šablona (vestavěná, z projektu, nebo klíč knihovny dílů) a míry nového kusu. */
export interface InHand {
  readonly template: string;
  readonly name: string;
  readonly params: ItemParams;
  readonly materials?: Readonly<Record<string, Id>>;
}

export interface PlaceTool extends InHand {
  /** Dlaždice, která nástroj zapnula. */
  readonly tile: string;
  /** Mezi dvě skříně: sedák nebo opěrák; chybí = na plochu. */
  readonly pose?: BetweenPose;
  /** Plocha zvolená v panelu; null = plochu určí kurzor. */
  readonly face: Face | null;
  /** Úkon na desce (čalounění, doplněk, výřez, podpěra) místo kusu ze šablony (interaction/board-placer.ts). */
  readonly job?: BoardJob;
  /** Přesouvaný kus; chybí = nový. */
  readonly moving?: Id;
  readonly angle: number;
}

/** Rozměr psaný z klávesnice: na ploše zleva a shora, mezi skříněmi výška. */
export type TypedField = 'left' | 'top';

export interface PlaceCursor {
  readonly spot: FaceSpot | null;
  readonly gap: RowGap | null;
  /** Dosah přichycení v mm; 0 = Alt. */
  readonly tol: number;
}

interface State {
  readonly cabinetId: Id;
  readonly t: PlaceTool;
  readonly at: PlaceCursor | null;
  readonly typed: Readonly<Partial<Record<TypedField, string>>>;
  readonly field: TypedField;
  readonly pick: number;
  /** Mezera mezi skříněmi, které nejsou v jedné sestavě: čeká na „Spojit a vložit“ (gap-join.ts). */
  readonly join: RowGap | null;
}

let state: State | null = null;

export const placeStateOf = (id: Id): State | null => (state?.cabinetId === id ? state : null);
export const placeToolOf = (id: Id): PlaceTool | null => placeStateOf(id)?.t ?? null;

/** Vezme věc do ruky (null = odloží). */
export function setPlaceTool(s: Session, id: Id, t: PlaceTool | null) {
  state = t && { cabinetId: id, t, at: null, typed: {}, field: 'left', pick: 0, join: null };
  s.changed();
}

/** Změna měr, plochy nebo úhlu věci v ruce. */
export function patchPlaceTool(s: Session, id: Id, p: Partial<PlaceTool>) {
  const st = placeStateOf(id);
  if (!st) return;
  state = { ...st, t: { ...st.t, ...p } };
  s.changed();
}

/** Kurzor nebo psaná čísla; model ani panel se nemění. */
export function patchPlaceState(
  s: Session,
  id: Id,
  p: Partial<Pick<State, 'at' | 'typed' | 'field' | 'pick' | 'join'>>,
) {
  const st = placeStateOf(id);
  if (!st) return;
  state = { ...st, ...p };
  s.changed('cursor');
}

/** Míry, vzor a potah posledního panelu – další panel je převezme (maketa 6). */
export interface PanelDraft {
  readonly params: ItemParams;
  readonly materials?: Readonly<Record<string, Id>>;
  /** Stránka Čalounění: celá deska, nebo panel s vlastní mírou. */
  readonly whole: boolean;
  /** Plocha zvolená v panelu dřív, než se vzal panel do ruky; platí jen v editoru téže skříně. */
  readonly face: { readonly cabinetId: Id; readonly face: Face } | null;
}

const FIRST: PanelDraft = {
  params: { width: 400, height: 400, thickness: 60, pattern: 'diamonds' },
  whole: true,
  face: null,
};
const drafts = new WeakMap<Session, PanelDraft>();

export const panelDraft = (s: Session): PanelDraft => drafts.get(s) ?? FIRST;
export function setPanelDraft(s: Session, p: Partial<PanelDraft>) {
  drafts.set(s, { ...panelDraft(s), ...p });
  s.changed();
}

/** Plocha zvolená v editoru téhle skříně; smazaná deska už neplatí. */
export function draftFace(s: Session, id: Id): Face | null {
  const f = panelDraft(s).face;
  return f?.cabinetId === id && faceFrame(s.model, f.face.host, f.face.side) ? f.face : null;
}
export const setDraftFace = (s: Session, id: Id, face: Face | null) =>
  setPanelDraft(s, { face: face && { cabinetId: id, face } });
