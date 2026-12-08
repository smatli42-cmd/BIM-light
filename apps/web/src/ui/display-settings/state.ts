// Stav okna Nastavení zobrazení (jen rozhraní, do modelu nepatří): otevřeno, vybraná skupina, sloupce,
// vybraná buňka, filtr. Drží se u sezení, aby okno šlo otevřít odkudkoli (lišta, panel Vrstvy, Nastavení).
import type { Session } from '../../session/session.ts';
import { MEANINGS_GROUP, type ColumnMode } from './table-model.ts';

export interface DisplayUi {
  readonly open: boolean;
  readonly group: string;
  readonly mode: ColumnMode;
  /** Vybraná buňka: klíč řádku a klíč sloupce (Column.id). */
  readonly cell: { readonly row: string; readonly column: string } | null;
  readonly query: string;
  readonly onlyModified: boolean;
}

const INITIAL: DisplayUi = {
  open: false,
  group: MEANINGS_GROUP,
  mode: 'styles',
  cell: null,
  query: '',
  onlyModified: false,
};

const states = new WeakMap<Session, DisplayUi>();

export const displayUi = (s: Session): DisplayUi => states.get(s) ?? INITIAL;

export function setDisplayUi(s: Session, patch: Partial<DisplayUi>) {
  states.set(s, { ...displayUi(s), ...patch });
  s.changed();
}

/** Otevře okno; `group` ho otevře rovnou na skupině (odkaz z panelu Vrstvy nebo z info boxu). */
export function openDisplaySettings(s: Session, group?: string) {
  setDisplayUi(s, { open: true, ...(group ? { group, cell: null } : {}) });
}

export const closeDisplaySettings = (s: Session) => setDisplayUi(s, { open: false });
