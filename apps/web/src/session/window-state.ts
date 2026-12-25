// Stav rozhraní oken a dveří mimo model (jeden na session, jako stav 3D okna): výchozí typ nástrojů
// Okno / Dveře a úprava typu v Editoru typů (katalog okna-dveře 21, 23). Model mění jen příkazy.
import { templateByKey, type Id, type WindowKind, type WindowType } from '@bim-light/core';
import type { Session } from './session.ts';
import { dropMaterialPick } from './material-pick.ts';

/** Co nástroj vloží: typ projektu, nebo šablonu (při prvním použití se zkopíruje do projektu). */
export type WindowChoice =
  | { readonly template: string }
  /** `from` = šablona, ze které typ vznikl: zmizí-li typ krokem Zpět, vkládá se dál ona. */
  | { readonly typeId: Id; readonly from?: string };

type Requested = 'grid' | 'dims' | 'place';

interface WindowUi {
  choice: Record<WindowKind, WindowChoice>;
  mirror: boolean;
  /** Sekce, kterou má okno Editoru typů při příštím vykreslení otevřít. */
  section: Requested | null;
  /** Je v Editoru typů otevřené členění? */
  gridOpen: boolean;
  /** Parapet dalších vložených oken (null = výchozí z typu). */
  sill: number | null;
}

const states = new WeakMap<Session, WindowUi>();

export function windowUi(s: Session): WindowUi {
  let u = states.get(s);
  if (!u) {
    u = {
      choice: { window: { template: 'okno-1k' }, door: { template: 'dvere-1k' } },
      mirror: false,
      section: null,
      gridOpen: false,
      sill: null,
    };
    states.set(s, u);
  }
  return u;
}

/** Volba, která jde vložit: typ, který v projektu (už) není, nahradí jeho šablona. */
export function placedChoice(s: Session, kind: WindowKind): { typeId: Id } | { template: string } {
  const c = windowUi(s).choice[kind];
  if ('template' in c) return { template: c.template };
  if (s.model.windowTypes[c.typeId]) return { typeId: c.typeId };
  return { template: c.from ?? (kind === 'door' ? 'dvere-1k' : 'okno-1k') };
}

/** Typ projektu z volby (nebo null, když je zvolená šablona či typ zmizel). */
export function chosenType(s: Session, kind: WindowKind): WindowType | null {
  const c = windowUi(s).choice[kind];
  return 'typeId' in c ? (s.model.windowTypes[c.typeId] ?? null) : null;
}

/** Šířka a výchozí parapet volby (typ nebo šablona). */
export function choiceSize(s: Session, kind: WindowKind): { width: number; height: number; sill: number } {
  const t = chosenType(s, kind);
  if (t) return t;
  const c = placedChoice(s, kind);
  const tpl = 'template' in c ? templateByKey(c.template) : undefined;
  return tpl ?? { width: 900, height: 1200, sill: kind === 'door' ? 0 : 900 };
}

function openTypes(s: Session, typeId: Id, section: Requested) {
  const u = windowUi(s);
  u.section = section;
  u.gridOpen = section === 'grid';
  dropMaterialPick(s);
  s.typeEditor = typeId;
  s.changed();
}

/** Úprava členění okna: Editor typů otevřený na sekci Členění (dvojklik, Ctrl+T, „Upravit graficky“). */
export const openWindowEditor = (s: Session, typeId: Id) => openTypes(s, typeId, 'grid');

/** Editor typů otevřený na sekci Osazení a ostění (odkaz z info panelu okna). */
export const openWindowReveal = (s: Session, typeId: Id) => openTypes(s, typeId, 'place');

/** Co je z typu okna otevřené: členění (`graphic`), jiná sekce Editoru typů (`types`), nebo nic. */
export function openWindowEditorKind(s: Session): { open: 'graphic' | 'types' | 'none'; typeId: Id | null } {
  const t = s.typeEditor;
  if (!t || !s.model.windowTypes[t]) return { open: 'none', typeId: null };
  return { open: windowUi(s).gridOpen ? 'graphic' : 'types', typeId: t };
}

/** Otevření členění / typu / zavření (nástroj AI app_editor, Rozhodl Code 34). */
export function switchWindowEditor(s: Session, to: 'graphic' | 'types' | 'none', typeId: Id) {
  if (to !== 'none') {
    const now = openWindowEditorKind(s);
    if (now.open === to && now.typeId === typeId) return;
    return openTypes(s, typeId, to === 'graphic' ? 'grid' : 'dims');
  }
  dropMaterialPick(s);
  // Zavřít jen editor okna – editor typů stěny, střechy… zůstane otevřený.
  if (s.typeEditor && s.model.windowTypes[s.typeEditor]) s.typeEditor = null;
  s.changed();
}

/** Typ okna vybraného otvoru (pro dvojklik a „Upravit…“). */
export function selectedWindowType(s: Session): Id | null {
  for (const id of s.selection.openings) {
    const t = s.model.openings[id]?.fill?.typeId;
    if (t && s.model.windowTypes[t]) return t;
  }
  return null;
}
