// Funkční klávesy AutoCADu (návrh Editor 2D -2, 4.4; ED2, přepínač ed2): F3 úchop objektů, F7 zobrazení rastru,
// F9 krok rastru (přichytávání k rastru – zvlášť od F3 a F7, pokyn uživatele 2026-12-15), F8 ortho,
// F10 polární úhly, F11 vodítka (pomocné čáry) – v Editoru 2D i v celém programu. Jen volby obrazovky.
import type { ScreenOptions } from './screen.ts';
import type { Session } from './session.ts';

/** Rozteč rastru po F7 (mm), když ho uživatel ještě nenastavil. */
const GRID_DEFAULT = 100;
let lastGrid = GRID_DEFAULT;

export interface FKeyDef {
  readonly key: 'F3' | 'F7' | 'F8' | 'F9' | 'F10' | 'F11';
  readonly label: string;
  /** Je volba zapnutá? */
  on(s: Session): boolean;
  toggle(s: Session): void;
}

const screenKey = (
  key: FKeyDef['key'],
  label: string,
  field: 'snap' | 'gridSnap' | 'ortho' | 'polar' | 'guides',
): FKeyDef => ({
  key,
  label,
  on: (s) => s.screen[field],
  toggle: (s) => {
    s.screen = { ...s.screen, [field]: !s.screen[field] } as ScreenOptions;
  },
});

export const FKEYS: readonly FKeyDef[] = [
  screenKey('F3', 'Úchop objektů', 'snap'),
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
  screenKey('F9', 'Krok rastru', 'gridSnap'),
  screenKey('F10', 'Polární úhly', 'polar'),
  screenKey('F11', 'Vodítka', 'guides'),
];

/**
 * Co je zapnuté mimo běžný stav a mění pohyb kurzoru (popisek tlačítka Přichytávání); prázdné = nic.
 */
export function snapExtras(s: Session): string {
  const { ortho, step, gridSnap } = s.screen;
  return [ortho && 'Ortho', step && `${step} mm`, gridSnap && 'Po rastru'].filter(Boolean).join(' · ');
}

/** F-klávesa: přepne volbu a ohlásí ji; true = zpracováno. */
export function fKey(s: Session, key: string): boolean {
  const def = FKEYS.find((d) => d.key === key);
  if (!def) return false;
  def.toggle(s);
  s.toast(`${def.label}: ${def.on(s) ? 'zapnuto' : 'vypnuto'} (${def.key})`);
  s.changed();
  return true;
}
