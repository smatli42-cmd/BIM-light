// Obrázky funkcí: řádky záložky Nastavit – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, R, D, E, T, type PicSet } from './base.ts';
import { cab } from './cabinet.ts';
import { oblique } from './oblique.ts';
import { cushion } from './upholstery.ts';

export const SETTINGS: PicSet = {};
const def = into(SETTINGS);
def('rozmery', () => {
  const q = oblique(18, 48, 0.34);
  return (
    q.box(0, 0, 0, 96, 60, 118, 'g') +
    D('M18 54H50.600M15 57l6 -6M47.600 57l6 -6M12 48V8M9 51l6 -6M9 11l6 -6', 'dm')
  );
});
def(
  'materialy',
  cab(
    () =>
      R(9.6, 3.6, 56.8, 51.8, 'nb') +
      D(
        'M10 16C24 12 30 22 44 17s18 0 22 -2M10 26c14 -4 20 6 34 1s18 0 22 -2M10 36c14 -4 20 6 34 1s18 0 22 -2M10 46c14 -4 20 6 34 1s18 0 22 -2',
        'nl',
      ),
  ),
);
def('oznaceni', () => R(14, 4, 34, 52, 'gf') + E(54, 20, 15, 15, 'nf') + T(54, 24.4, 'A20', 'txw'));
def(
  'poloha',
  () =>
    R(2, 2, 72, 7, 'wall') +
    R(2, 2, 7, 56, 'wall') +
    D('M9 58V9H74', 'gl') +
    R(26, 9, 32, 20, 'nt') +
    D('M9 38H26M9 35v6M26 35v6', 'dm') +
    D('M52 46a12 12 0 0 1 -20 0M32 52v-6h6', 'ar'),
);
// Stěna, na které předmět visí: řez stěnou a kus zády k ní (navrh-zarizovaci-predmety Z1).
def(
  'vyvody',
  () =>
    R(2, 4, 72, 52, 'wall') +
    D('M28 24m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M48 24m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0', 'nt') +
    D('M38 42m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M27 42h22M38 31v22', 'nt'),
);
def('stena', () => R(2, 4, 72, 12, 'wall') + R(24, 16, 28, 34, 'nt') + D('M38 54V22M33 27l5 -5 5 5', 'ar'));
def(
  'pole',
  () =>
    cushion('svisle', 6, 14, 19, 32, 0.8) +
    cushion('svisle', 28.5, 14, 19, 32, 0.8) +
    cushion('svisle', 51, 14, 19, 32, 0.8),
);
def(
  'potah',
  () =>
    R(8, 8, 60, 44, 'cs', 4) +
    D('M8 20C24 14 40 30 68 18M8 32C24 26 40 42 68 30M8 44C24 38 40 54 68 42', 'cl'),
);
