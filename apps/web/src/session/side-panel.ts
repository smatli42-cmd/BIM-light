// Stav pravého panelu po revizi R6 (docs/STAV-pravy-panel.md): otevřená sekce, dlaždice
// a hledání Knihovny a volba, jestli panel na malém okně vyjíždí přes výkres, nebo stojí vedle něj.
// Volba obrazovky, ne data projektu; pamatuje se v prohlížeči (platform/stored.ts, základ 35a).
import { readStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import type { Session } from './session.ts';
import { uiK } from './ui-scale.ts';

export type SideSection = 'contents' | 'layers' | 'library' | 'info' | 'ai' | 'help';
export type LibraryKind = 'types' | 'materials' | 'appearances' | 'hatches' | 'library2d' | 'furniture';
/** Panel vpravo: vyjíždí přes výkres (výchozí), nebo stojí vedle něj. Na velkém okně je vedle vždy. */
export type PanelMode = 'slide' | 'beside';

export interface SidePanelState {
  readonly open: SideSection | null;
  readonly kind: LibraryKind;
  /** Hledání v celé knihovně. */
  readonly query: string;
  readonly mode: PanelMode;
  /** Z panelu se vzal kus na kurzor: vysunutý panel se zavře, jakmile myš odejde do výkresu. */
  readonly taken: boolean;
  /** Kolikrát se z panelu otevřel pohled: vysunutý panel se zavře, i když ho okno už ukazuje (maketa R6). */
  readonly opened: number;
}

export const MODE_STORED: StoredSpec<PanelMode> = {
  key: 'bim-light.side-panel',
  version: 1,
  fallback: () => 'slide',
  parse: (data) => (data === 'slide' || data === 'beside' ? data : undefined),
};

/** Malé okno: pod 125 rem (1500 px při velikosti Střední, 1 rem = 10 px × násobek). */
export const NARROW_REM = 125;
export const isNarrow = (width: number, k: number = uiK()): boolean => width < NARROW_REM * 10 * k;

const states = new WeakMap<Session, SidePanelState>();
const initial = (): SidePanelState => ({
  open: null,
  kind: 'types',
  query: '',
  mode: readStored(MODE_STORED),
  taken: false,
  opened: 0,
});

export function sidePanel(s: Session): SidePanelState {
  const st = states.get(s) ?? initial();
  states.set(s, st);
  return st;
}

export function setSidePanel(s: Session, patch: Partial<SidePanelState>) {
  states.set(s, { ...sidePanel(s), ...patch });
  s.changed();
}

const started = new WeakSet<Session>();
/** Sekce otevřená po startu; podruhé už nic nemění (panel se mohl vykreslit znovu). */
export function startSidePanel(s: Session, open: SideSection | null) {
  if (started.has(s)) return;
  started.add(s);
  if (!sidePanel(s).open) states.set(s, { ...sidePanel(s), open });
}

/** Otevře sekci, u Knihovny i dlaždici (odkazy z jiných míst programu). */
export function openSide(s: Session, open: SideSection, kind?: LibraryKind) {
  setSidePanel(s, { open, taken: false, ...(kind && { kind, query: '' }) });
}

export const closeSide = (s: Session) => setSidePanel(s, { open: null, taken: false });

/** V panelu se kliklo na pohled, výkaz nebo výkres. */
export const viewPicked = (s: Session) => setSidePanel(s, { opened: sidePanel(s).opened + 1 });

/** Klik na sekci v liště: otevřená se zavře, jiná se otevře. */
export const toggleSide = (s: Session, section: SideSection) =>
  sidePanel(s).open === section ? closeSide(s) : openSide(s, section);

export function setPanelMode(s: Session, mode: PanelMode) {
  writeStored(MODE_STORED, mode);
  setSidePanel(s, { mode });
}

/** Obnovit rozhraní: úložiště je smazané, panel se vrátí na výchozí chování. */
export const resetPanelMode = (s: Session) => setSidePanel(s, { mode: readStored(MODE_STORED) });
