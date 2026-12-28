// Stav 3D okna (koncepce rozhraní, část 2 E a G, řádek 10). Okno ukazuje uložený 3D pohled z modelu
// (View3d: styl, filtr, vrstvy, rozsah podlaží, ořezový kvádr – mění se příkazy view3d.*, jdou přes AI
// i Undo). Volba obrazovky (jako rozvržení oken) je jen: otevřené / zavřené a který 3D pohled. „Jen výběr“
// (F4) je dočasná izolace 3D pohledu (view.isolateTemporary, jako Revit HI). Drží se vedle Session.
import { isStoredSafeMode } from '../platform/stored.ts';
import { foundationSummary, type Camera3d, type Id, type Projection3d, type View3d } from '@bim-light/core';
import type { Box3D } from '@bim-light/core/solids-3d';
import type { Session } from '../session/session.ts';
import { tabExists, windowTabs, withTab, type ViewTab } from '../session/tabs.ts';
import { selectionElements } from './pick-element.ts';
import { enterTool3D, leaveTool3D } from './tool-3d.ts';

export interface View3DState {
  open: boolean;
  /** Zvýší se při každém „zobrazit“: okno pak přiblíží kameru na obsah. */
  fit: number;
  /** Příští přiblížení je na obsah (Zobrazit výběr / vše), ne na uloženou kameru pohledu. */
  fitAll: boolean;
  /** Zobrazený 3D pohled; null nebo smazaný = první v projektu. */
  viewId: Id | null;
  /** Pracuje se ve 3D okně (klik do něj): zvýrazní se okno i 3D pohled v Obsahu. */
  focused: boolean;
  /** 3D nahradilo jediné okno půdorysu (otevřeno z Obsahu): ukazuje se jen 3D okno. */
  solo: boolean;
  /** Záložky 3D okna: historie okna, které 3D nahradilo, a 3D pohledy (session/tabs.ts). */
  tabs: ViewTab[];
  /** Zobrazit skryté prvky (žárovka): skryté červeně, klik odkryje (reveal.ts). */
  reveal: boolean;
  /** Skříně s otevřenými dvířky a povysunutými zásuvkami (editor skříně, E3); jen zobrazení. */
  openCabinets: boolean;
  /** Projekce okna, dokud se kamera neuloží (hotový směr z rohu); null = projekce pohledu. */
  projection: Projection3d | null;
  /** Kamera otevřeného okna jako parametry příkazu view3d.setCamera; null = okno nekreslí. */
  camera: (() => Camera3d & { projection: Projection3d }) | null;
  /** Kamera, se kterou se okno poprvé otevře (načtená nová verze souboru, session/keep-view.ts). */
  start: (Camera3d & { projection: Projection3d }) | null;
}

const states = new WeakMap<Session, View3DState>();

/** Odkaz s `&3d` otevře 3D okno hned po načtení (např. `?ukazka=dum&3d`). */
// V bezpečném režimu (základ 35b) se 3D z adresy neotevře.
const openFromUrl = () =>
  typeof location !== 'undefined' && !isStoredSafeMode() && new URLSearchParams(location.search).has('3d');

export function view3d(s: Session): View3DState {
  let st = states.get(s);
  if (!st) {
    st = {
      open: openFromUrl(),
      fit: 0,
      fitAll: false,
      viewId: null,
      focused: false,
      solo: false,
      tabs: [],
      reveal: false,
      openCabinets: false,
      projection: null,
      camera: null,
      start: null,
    };
    states.set(s, st);
  }
  return st;
}

/**
 * Otevře 3D okno vedle půdorysu. `selection` = Zobrazit výběr ve 3D (F4): dočasná izolace 3D pohledu na vybrané
 * prvky a hostitele vybraných otvorů; bez výběru, nebo Zobrazit vše (Shift+F4) dočasný stav zruší (jako Archicad).
 */
export function show3D(s: Session, selection: boolean) {
  const ids = selection ? [...selectionElements(s.model, s.selection.ids())] : [];
  const viewId = active3d(s).id;
  if (ids.length) s.run('view.isolateTemporary', { viewId, elementIds: ids });
  else if (active3d(s).temporary) s.run('view.resetTemporary', { viewId });
  open3D(s, true);
}

/**
 * Otevře 3D okno s pohledem, jak je uložený: skrytí v pohledu ani dočasné skrytí / izolace se nemění
 * (požadavek uživatele 2026-11-28 – po návratu z půdorysu zůstane střecha skrytá).
 */
export function open3D(s: Session, fitAll = false) {
  const st = view3d(s);
  st.open = true;
  st.fitAll = fitAll;
  st.projection = null;
  st.fit++;
  s.changed();
}

export function close3D(s: Session) {
  const focused = view3d(s).focused;
  view3d(s).open = false;
  view3d(s).focused = false;
  view3d(s).openCabinets = false;
  if (focused) leaveTool3D(s);
  view3d(s).solo = false;
  view3d(s).reveal = false;
  s.changed();
}

/** Klik do 3D okna: pracuje se v něm (zvýraznění okna a položky v Obsahu). */
export function focus3D(s: Session) {
  const st = view3d(s);
  if (st.focused || !st.open) return;
  st.focused = true;
  enterTool3D(s);
  s.changed();
}

/** Klik do okna půdorysu: 3D okno už není to, ve kterém se pracuje. */
export function blur3D(s: Session) {
  const st = view3d(s);
  if (!st.focused) return;
  st.focused = false;
  leaveTool3D(s);
  s.changed();
}

/** Je 3D okno to, ve kterém se pracuje? */
export const is3DFocused = (s: Session) => view3d(s).open && view3d(s).focused;

/**
 * Otevře 3D pohled z Obsahu v okně, ve kterém se pracuje (princip Arditu, pokyn uživatele 2026-11-27):
 * otevřené 3D okno jen přepne pohled; jinak 3D nahradí aktivní okno půdorysu – u dvou oken vedle sebe
 * zůstane druhé půdorysné okno, u jediného okna se ukáže jen 3D.
 */
export function open3DView(s: Session, viewId: Id) {
  const st = view3d(s);
  st.viewId = viewId;
  if (!st.open) {
    // Záložky okna, které 3D nahradí, přejdou do 3D okna (a po návratu zpět).
    st.tabs = windowTabs(s, s.active);
    if (s.windows.length > 1) {
      s.windows.splice(s.active, 1);
      s.active = 0;
    } else st.solo = true;
  }
  st.tabs = withTab(st.tabs, { kind: '3d', id: viewId });
  if (!st.focused) enterTool3D(s);
  st.focused = true;
  open3D(s);
}

/** Ukazuje 3D pohled jen základy (dočasná izolace přesně na pasy a desku nad nimi)? */
export function isFoundationOnly(s: Session): boolean {
  const t = active3d(s).temporary;
  if (t?.mode !== 'isolate' || !Object.keys(s.model.footings).length) return false;
  const own = new Set(foundationSummary(s.model).elementIds);
  return t.elementIds.length === own.size && t.elementIds.every((id) => own.has(id));
}

/** Jen základy (maketa T1): schová zbytek domu dočasnou izolací, vypnutí vrátí celý model. */
export function setFoundationOnly(s: Session, on: boolean) {
  const viewId = active3d(s).id;
  const { elementIds } = foundationSummary(s.model);
  if (on) s.run('view.isolateTemporary', { viewId, elementIds });
  else s.run('view.resetTemporary', { viewId });
  open3D(s, true);
}

/** 3D pohled, který okno ukazuje (vybraný, jinak první v projektu – projekt má vždy aspoň jeden). */
export function active3d(s: Session): View3d {
  const id = view3d(s).viewId;
  const v = (id && s.model.views3d[id]) || Object.values(s.model.views3d)[0];
  if (!v) throw new Error('Projekt nemá 3D pohled');
  return v;
}

/** Projekce, kterou okno právě ukazuje (hotový směr z rohu ji mění jen v okně). */
export const shownProjection = (s: Session): Projection3d => view3d(s).projection ?? active3d(s).projection;

export function pick3d(s: Session, viewId: Id) {
  view3d(s).viewId = viewId;
  view3d(s).tabs = withTab(view3d(s).tabs, { kind: '3d', id: viewId });
  view3d(s).fitAll = false;
  view3d(s).projection = null;
  view3d(s).fit++;
  s.changed();
}

/**
 * Nový 3D pohled z okna („+ Nový pohled z okna“ i Uložit jako nový pohled): kopie pohledu (vrstvy, řez, dočasný
 * výběr…) s kamerou, jak je v okně, zařazená mezi Pohledy; okno na ni přejde.
 */
export function newView3dFromWindow(s: Session): Id | null {
  const camera = view3d(s).camera?.();
  if (!camera) return null;
  const r = s.run('view3d.create', { fromViewId: active3d(s).id, camera });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return null;
  pick3d(s, id);
  s.toast(`Nový 3D pohled „${active3d(s).name}“ – najdeš ho v Obsahu a v Organizátoru.`);
  return id;
}

/** Rozsah podlaží 3D pohledu (příkaz view3d.setStoreys); null nebo všechna = vše. */
export function setStoreys3D(s: Session, ids: readonly Id[] | null) {
  const all = Object.keys(s.model.storeys);
  const storeyIds = ids && ids.length < all.length ? [...ids] : null;
  s.run('view3d.setStoreys', { viewId: active3d(s).id, storeyIds });
}

/** Ořezový kvádr 3D pohledu (příkaz view3d.setSectionBox); null = vypnout. */
export function setBox3D(s: Session, box: Box3D | null) {
  s.run('view3d.setSectionBox', { viewId: active3d(s).id, sectionBox: box });
}

/** Záložky 3D okna: uložené platné + zobrazený 3D pohled. */
export const tabs3D = (s: Session): ViewTab[] =>
  withTab(
    view3d(s).tabs.filter((t) => tabExists(s, t)),
    { kind: '3d', id: active3d(s).id },
  );
