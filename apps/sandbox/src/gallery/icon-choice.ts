// Volba podoby BIM ikon v galerii ikon (#ikony, připomínka uživatele 2026-12-01): u každé ikony dnes / A / B / C
// / vlastní SVG s poznámkou. Je to nastavení aplikace jednoho uživatele, ne data projektu: pamatuje se jen
// v prohlížeči přes platform/stored.ts (základ 35a). Souhrn se kopíruje do chatu koordinátorovi.
import type { IconName } from '../ui/icons/paths.ts';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';

/** Volba u jedné ikony: 'dnes', klíč varianty ('A', 'B', 'C') nebo 'vlastni'. */
export type IconPick = string;

export interface IconChoice {
  readonly picks: Readonly<Record<string, IconPick>>;
  /** Vložené SVG vlastní varianty (text, jak ho uživatel vložil). */
  readonly custom: Readonly<Record<string, string>>;
  /** Poznámky prvního kola (v souhrnu „Starší poznámky (zapracováno)“). */
  readonly notes: Readonly<Record<string, string>>;
  /** Poznámky k Návrhu k odsouhlasení (oprava 2026-12-01: oddělené od starších). */
  readonly draftNotes: Readonly<Record<string, string>>;
}

export const EMPTY_CHOICE: IconChoice = { picks: {}, custom: {}, notes: {}, draftNotes: {} };

/** Další BIM ikony z docs/navrh-ikon.md: zatím jen dnes / vlastní (krok 5 zadání koordinátora). */
export const OTHER_BIM_ICONS: readonly [IconName, string][] = [
  ['wall', 'Stěna'],
  ['window', 'Okno'],
  ['door', 'Dveře'],
  ['opening', 'Otvor'],
  ['roof', 'Střecha'],
  ['section', 'Řez'],
  ['elevation', 'Pohled'],
  ['dimension', 'Kóta'],
  ['angle', 'Úhel'],
  ['level-dim', 'Výšková kóta'],
  ['comp-tag', 'Popis skladby'],
  ['bulb', 'Elektro'],
];

const strings = (x: unknown): Record<string, string> => {
  const o = plainObject(x) ?? {};
  return Object.fromEntries(Object.entries(o).filter((e): e is [string, string] => typeof e[1] === 'string'));
};

export const ICON_CHOICE_STORED: StoredSpec<IconChoice> = {
  key: 'bim-light.icon-choice',
  version: 2,
  fallback: () => EMPTY_CHOICE,
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    const [picks, custom, notes] = [strings(o['picks']), strings(o['custom']), strings(o['notes'])];
    return { picks, custom, notes, draftNotes: strings(o['draftNotes']) };
  },
  // Verze 1 neměla poznámky k návrhu; výběr, vlastní SVG i poznámky zůstanou (volba se neztratí).
  migrate: { 1: (d) => ({ ...plainObject(d), draftNotes: {} }) },
};

export const loadIconChoice = (): IconChoice => readStored(ICON_CHOICE_STORED);
export const saveIconChoice = (c: IconChoice) => writeStored(ICON_CHOICE_STORED, c);

/** Nová volba s jednou změnou (pick / custom / poznámka u ikony); prázdný text položku smaže. */
export function withEntry(c: IconChoice, part: keyof IconChoice, icon: string, value: string): IconChoice {
  const next = Object.fromEntries(Object.entries(c[part]).filter(([k]) => k !== icon));
  if (value) next[icon] = value;
  return { ...c, [part]: next };
}
