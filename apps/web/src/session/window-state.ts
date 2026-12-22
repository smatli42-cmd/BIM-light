// Stav rozhraní oken a dveří mimo model (jeden na session, jako stav 3D okna): výchozí typ nástrojů
// Okno / Dveře a stav editoru okna (katalog okna-dveře 21, 23). Model mění jen příkazy.
import { templateByKey, type GridPath, type Id, type WindowKind, type WindowType } from '@bim-light/core';
import { flag } from '../flags.ts';
import { openUndoScope } from './history.ts';
import type { Session } from './session.ts';
import { dropMaterialPick } from './material-pick.ts';

/** Co nástroj vloží: typ projektu, nebo šablonu (při prvním použití se zkopíruje do projektu). */
export type WindowChoice = { readonly typeId: Id } | { readonly template: string };

export interface WindowEditorState {
  typeId: Id;
  /** Vybrané pole (cesta v mřížce), nebo null. */
  path: GridPath | null;
  tool: 'select' | 'cols' | 'stulp' | 'rows';
  side: 'inside' | 'outside';
  view: '2d' | '3d';
  /** Otevřený z editoru typů: Hotovo / Esc se vrátí do něj (připomínka uživatele 2026-12-10). */
  back?: boolean;
}

interface WindowUi {
  choice: Record<WindowKind, WindowChoice>;
  mirror: boolean;
  editor: WindowEditorState | null;
  /** Sekce, kterou má okno Editoru typů při příštím vykreslení otevřít (členění = dřívější grafický editor). */
  section: 'grid' | 'dims' | null;
  /** Je v Editoru typů otevřené členění? */
  gridOpen: boolean;
  /** Parapet dalších vložených oken (null = výchozí z typu). */
  sill: number | null;
  /** Záložka info boxu vybraného okna (Ardit Instance / Typ). */
  tab: 'instance' | 'type';
}

const states = new WeakMap<Session, WindowUi>();

export function windowUi(s: Session): WindowUi {
  let u = states.get(s);
  if (!u) {
    u = {
      choice: { window: { template: 'okno-1k' }, door: { template: 'dvere-1k' } },
      mirror: false,
      editor: null,
      section: null,
      gridOpen: false,
      sill: null,
      tab: 'instance',
    };
    states.set(s, u);
  }
  if (u.editor && !s.model.windowTypes[u.editor.typeId]) u.editor = null;
  return u;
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
  const c = windowUi(s).choice[kind];
  const tpl = 'template' in c ? templateByKey(c.template) : undefined;
  return tpl ?? { width: 900, height: 1200, sill: kind === 'door' ? 0 : 900 };
}

/** Členění v okně Editoru typů – náhrada grafického editoru (?flags=editor-typu-okna-2). */
const gridInTypes = () => flag('editor-typu-okna-2');

function openTypes(s: Session, typeId: Id, section: 'grid' | 'dims') {
  const u = windowUi(s);
  u.section = section;
  u.gridOpen = section === 'grid';
  dropMaterialPick(s);
  s.typeEditor = typeId;
  s.changed();
}

/** Grafický editor okna; `back` = otevřený z editoru typů (Hotovo se do něj vrátí). */
export function openWindowEditor(s: Session, typeId: Id, back = false) {
  if (gridInTypes()) return openTypes(s, typeId, 'grid');
  // Zpět v editoru nevrátí nic staršího než jeho otevření (revize 62-1).
  openUndoScope(s, 'window-editor', () => windowUi(s).editor !== null);
  windowUi(s).editor = { typeId, path: null, tool: 'select', side: 'inside', view: '2d', back };
  dropMaterialPick(s);
  s.typeEditor = null;
  s.changed();
}

/** Zavře grafický editor; otevřený z editoru typů se vrátí na týž typ v editoru typů. */
export function closeWindowEditor(s: Session) {
  const e = windowUi(s).editor;
  windowUi(s).editor = null;
  if (e?.back) s.typeEditor = e.typeId;
  s.changed();
}

/** Editor typu okna, který je otevřený: grafický, základní (editor typů na typu okna), nebo žádný. */
export function openWindowEditorKind(s: Session): { open: 'graphic' | 'types' | 'none'; typeId: Id | null } {
  const e = windowUi(s).editor;
  if (e) return { open: 'graphic', typeId: e.typeId };
  const t = s.typeEditor;
  if (!t || !s.model.windowTypes[t]) return { open: 'none', typeId: null };
  return { open: gridInTypes() && windowUi(s).gridOpen ? 'graphic' : 'types', typeId: t };
}

/**
 * Přepnutí editorů typu okna (tlačítka ⇄ a nástroj AI app_editor, připomínka uživatele 2026-12-10, Rozhodl
 * Code 34):
 * do grafického (z editoru typů se Hotovo vrátí zpět), do základního editoru typů, nebo zavřít.
 */
export function switchWindowEditor(s: Session, to: 'graphic' | 'types' | 'none', typeId: Id) {
  if (gridInTypes() && to !== 'none') {
    const now = openWindowEditorKind(s);
    if (now.open === to && now.typeId === typeId) return;
    return openTypes(s, typeId, to === 'graphic' ? 'grid' : 'dims');
  }
  const e = windowUi(s).editor;
  if (to === 'graphic') {
    // Už otevřený grafický editor téhož typu zůstane, jak je (nástroj, výběr pole, návrat do editoru typů).
    if (e?.typeId === typeId) return;
    return openWindowEditor(s, typeId, e ? !!e.back : s.typeEditor !== null);
  }
  windowUi(s).editor = null;
  dropMaterialPick(s);
  if (to === 'types') s.typeEditor = typeId;
  // Zavřít jen editor okna – editor typů stěny, střechy… zůstane otevřený.
  else if (s.typeEditor && s.model.windowTypes[s.typeEditor]) s.typeEditor = null;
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
