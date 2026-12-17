// Obrázek na řádku skupiny panelu skříně (příručka vzhledu 5: obrázek 3 × 3 rem vlevo od názvu).
// Schéma skupiny: kvádr s kótou, sokl, police, dvířka, styl, úchytka, lišty, vzorek materiálu, ozubené kolo.
import type { GroupKey } from './summary.ts';

const D: Record<GroupKey, readonly [string, string][]> = {
  rozmery: [
    ['cp-body', 'M10 14H30V40H10Z'],
    ['cp-face-top', 'M10 14L16 8H36L30 14Z'],
    ['cp-face-side', 'M30 14L36 8V34L30 40Z'],
    ['cp-mark', 'M10 44H30M10 42V46M30 42V46'],
  ],
  sokl: [
    ['cp-body', 'M10 6H38V36H10Z'],
    ['cp-plinth', 'M13 36H38V42H13Z'],
    ['cp-mark', 'M4 42.5H44'],
  ],
  vnitrek: [
    ['cp-body', 'M10 6H38V42H10Z'],
    ['cp-mark', 'M10 18H38M10 30H38M24 6V42'],
  ],
  cela: [
    ['cp-body', 'M10 6H38V42H10Z'],
    ['cp-mark', 'M24 6V42M10 6L24 24L10 42M38 6L24 24L38 42'],
  ],
  vzhled: [
    ['cp-body', 'M14 6H34V42H14Z'],
    ['cp-glass', 'M18 10H30V38H18Z'],
  ],
  listy: [
    ['cp-body', 'M14 10H34V42H14Z'],
    ['cp-plinth', 'M8 10H14V42H8ZM8 4H40V10H8Z'],
  ],
  mat: [
    ['cp-body', 'M8 8H40V40H8Z'],
    ['cp-mark', 'M8 16C16 12 26 20 40 14M8 26C18 22 28 30 40 24M8 36C16 32 28 38 40 34'],
  ],
  adv: [
    ['cp-mark', 'M24 8V14M24 34V40M8 24H14M34 24H40M13 13L17 17M31 31L35 35M35 13L31 17M17 31L13 35'],
    ['cp-body', 'M18 24A6 6 0 1 0 30 24A6 6 0 1 0 18 24Z'],
  ],
};

export function GroupIcon({ g }: { g: GroupKey }) {
  return (
    <svg class="cp-gicon" viewBox="0 0 48 48" aria-hidden="true">
      {D[g].map(([cls, d], i) => (
        <path key={i} class={cls} d={d} />
      ))}
    </svg>
  );
}
