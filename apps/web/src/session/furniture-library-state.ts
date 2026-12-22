// Stav karty Nábytek okna Knihovna (maketa docs/maketa-moje-atypy.md body 1–3, 5; A5b-1; jen rozhraní, do
// modelu nepatří): vybraná kategorie, hledání, 3D / Pohled, velikost dlaždic, položka v panelu Položka,
// naposledy použité, sbalené Šablony programu a vkládání (natočení, nad podlahou, tažení do výkresu).
import type { Session } from './session.ts';
import { setLibraryUi, type TileSize } from './library-state.ts';
import { startAtypPlacing } from './atyp-library.ts';

export type FurnitureView = '3d' | 'front';
/** Kategorie vlevo; `recent` = Naposledy použité, `templates` = Šablony programu, null = všechny Moje atypy. */
export type FurnitureCat = string | null;
export const RECENT_CAT = '\u0000recent';
export const TEMPLATES_CAT = '\u0000templates';
/** Vlastní šablony předmětů projektu (editor šablon PS6). */
export const OWN_TEMPLATES_CAT = '\u0000own-templates';

export interface FurnitureUi {
  readonly cat: FurnitureCat;
  readonly query: string;
  readonly view: FurnitureView;
  readonly size: TileSize;
  /** Položka v panelu Položka vpravo (id). */
  readonly item: string | null;
  readonly recent: readonly string[];
  readonly templatesOpen: boolean;
  /** Vkládání (info box Nábytek): natočení ° a výška nad podlahou navíc (mm). */
  readonly turn: number;
  readonly lift: number;
  /** Položka přetažená z okna: puštění ve výkresu ji vloží. */
  readonly drop: boolean;
}

const INITIAL: FurnitureUi = {
  cat: null,
  query: '',
  view: '3d',
  size: 'large',
  item: null,
  recent: [],
  templatesOpen: false,
  turn: 0,
  lift: 0,
  drop: false,
};

export const RECENT_FURNITURE = 8;
const states = new WeakMap<Session, FurnitureUi>();

export const furnitureUi = (s: Session): FurnitureUi => states.get(s) ?? INITIAL;

export function setFurnitureUi(s: Session, patch: Partial<FurnitureUi>) {
  states.set(s, { ...furnitureUi(s), ...patch });
  s.changed();
}

/** Výběr kusu z okna (maketa bod 3): okno se zavře, kus visí na kurzoru; `drop` = taženo, vloží puštění. */
export function chooseFurniture(s: Session, id: string, drop = false) {
  const recent = [id, ...furnitureUi(s).recent.filter((x) => x !== id)].slice(0, RECENT_FURNITURE);
  states.set(s, { ...furnitureUi(s), recent, drop });
  setLibraryUi(s, { open: false });
  startAtypPlacing(s, id);
}
