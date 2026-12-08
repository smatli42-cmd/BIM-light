// Stav okna Nastavení zobrazení (jen rozhraní, do modelu nepatří): otevřeno, vybraná skupina, sloupce,
// jednoduché / podrobné, vybraná buňka, filtr, zobrazení náhledu. Drží se u sezení, aby okno šlo otevřít
// odkudkoli (lišta, panel Vrstvy, Nastavení, info box prvku).
import type { Session } from '../../session/session.ts';
import { MEANINGS_GROUP, type ColumnMode } from './table-model.ts';

/** Jednoduché = jen vidět / skrýt (vzor Archicad u značek); podrobné = pero, typ čáry, barva, volby. */
export type Look = 'simple' | 'full';

export interface DisplayUi {
  readonly open: boolean;
  readonly group: string;
  readonly mode: ColumnMode;
  readonly look: Look;
  /** Vybraná buňka: klíč řádku a klíč sloupce (Column.id). */
  readonly cell: { readonly row: string; readonly column: string } | null;
  readonly query: string;
  readonly onlyModified: boolean;
  /** Náhled: půdorys, nebo řez (u skupin, které mají obojí). */
  readonly preview: 'plan' | 'section';
}

const INITIAL: DisplayUi = {
  open: false,
  group: MEANINGS_GROUP,
  mode: 'styles',
  look: 'full',
  cell: null,
  query: '',
  onlyModified: false,
  preview: 'plan',
};

const states = new WeakMap<Session, DisplayUi>();

export const displayUi = (s: Session): DisplayUi => states.get(s) ?? INITIAL;

export function setDisplayUi(s: Session, patch: Partial<DisplayUi>) {
  states.set(s, { ...displayUi(s), ...patch });
  s.changed();
}

/**
 * Otevře okno; `group` ho otevře rovnou na skupině (odkaz z panelu Vrstvy), `cell` navíc na buňce (odkaz
 * „Upravit ve stylu…“ z info boxu: řádek položky a sloupec stylu pohledu).
 */
export function openDisplaySettings(
  s: Session,
  group?: string,
  cell?: { readonly row: string; readonly column: string },
) {
  const at = group ? { group, cell: cell ?? null, query: '', onlyModified: false } : {};
  setDisplayUi(s, {
    open: true,
    ...at,
    ...(cell ? { mode: 'styles' as const, preview: 'plan' as const } : {}),
  });
}

export const closeDisplaySettings = (s: Session) => setDisplayUi(s, { open: false });
