// Funkční klávesy AutoCADu (návrh Editor 2D -2, 4.4; ED2, přepínač ed2): F3 přichytávání, F7 rastr, F8 ortho,
// F10 polární úhly, F11 vodítka (pomocné čáry) – v Editoru 2D i v celém programu. Jen volby obrazovky.
import { flag } from '../flags.ts';
import type { ScreenOptions } from './screen.ts';
import type { Session } from './session.ts';

/** Rozteč rastru po F7 (mm), když ho uživatel ještě nenastavil. */
const GRID_DEFAULT = 100;
let lastGrid = GRID_DEFAULT;

export interface FKeyDef {
  readonly key: 'F3' | 'F7' | 'F8' | 'F10' | 'F11';
  readonly label: string;
  /** Je volba zapnutá? */
  on(s: Session): boolean;
  toggle(s: Session): void;
}

const screenKey = (
  key: FKeyDef['key'],
  label: string,
  field: 'snap' | 'ortho' | 'polar' | 'guides',
): FKeyDef => ({
  key,
  label,
  on: (s) => s.screen[field],
  toggle: (s) => {
    s.screen = { ...s.screen, [field]: !s.screen[field] } as ScreenOptions;
  },
});

export const FKEYS: readonly FKeyDef[] = [
  screenKey('F3', 'Přichytávání', 'snap'),
  {
    key: 'F7',
    label: 'Rastr',
    on: (s) => s.options.grid > 0,
    toggle: (s) => {
      if (s.options.grid > 0) lastGrid = s.options.grid;
      s.options.grid = s.options.grid > 0 ? 0 : lastGrid;
    },
  },
  screenKey('F8', 'Ortho', 'ortho'),
  screenKey('F10', 'Polární úhly', 'polar'),
  screenKey('F11', 'Vodítka', 'guides'),
];

/** F-klávesa: přepne volbu a ohlásí ji; true = zpracováno. */
export function fKey(s: Session, key: string): boolean {
  if (!flag('ed2')) return false;
  const def = FKEYS.find((d) => d.key === key);
  if (!def) return false;
  def.toggle(s);
  s.toast(`${def.label}: ${def.on(s) ? 'zapnuto' : 'vypnuto'} (${def.key})`);
  s.changed();
  return true;
}
