// Popisky a možnosti polí info boxu typu okna / dveří (rozděleno z WindowTypeFields.tsx, základ 33).
import { HANDLE_NAMES, LOCK_NAMES, ROSETTE_NAMES } from '@bim-light/core';

export const WINDOW_LABELS: Record<string, string> = {
  name: 'Název typu',
  mark: 'Značka',
  width: 'Šířka otvoru',
  height: 'Výška otvoru',
  joint: 'Připojovací spára',
  sill: 'Výchozí parapet',
  kind: 'Druh',
  rise: 'Vzepětí',
  high: 'Vyšší strana',
  depth: 'Hloubka',
  color: 'Barva rámu',
  materialName: 'Materiál rámu',
  sash: 'Šířka křídla',
  ref: 'Osazení od',
  offset: 'Odsazení',
  left: 'vlevo',
  right: 'vpravo',
  top: 'nahoře',
  on: 'Zapnuto',
  overhang: 'Přesah přes líc',
  side: 'Přesah do stran (za ostění)',
  thickness: 'Tloušťka',
  leaf: 'Tloušťka křídla',
  threshold: 'Výška prahu',
  railing: 'Zábradlí – výška',
  insulationOverlap: 'Přesah zateplení přes rám',
  frameless: 'Bezrámové (stěna přes celý rám)',
  handle: 'Klika / madlo',
  rosette: 'Rozeta / štít',
  lock: 'Zámek',
  hinges: 'Počet závěsů',
  handleHeight: 'Výška kliky (0 = střed)',
  closer: 'Samozavírač',
  ventilation: 'Mikroventilace',
  childLock: 'Dětská pojistka',
  product: 'Výrobek kování',
};

/** Popisky skupiny Rám a křídlo (šířka profilu, ne otvoru). */
export const FRAME_LABELS: Record<string, string> = {
  width: 'Šířka rámu',
  depth: 'Hloubka rámu',
};

/** Popisky skupin Ostění (šířka a hloubka ozubu, ne otvoru – připomínka uživatele 2026-12-10). */
export const REVEAL_LABELS: Record<string, string> = {
  kind: 'Druh',
  width: 'Ozub / rozšíření na stranu',
  depth: 'Hloubka ozubu od líce (0 = až k rámu)',
};

/** Popisky skupiny Překlad (stejná jména polí jako jinde v typu, jiný význam). */
export const LINTEL_LABELS: Record<string, string> = {
  on: 'Překlad nad otvorem',
  height: 'Výška překladu',
  bearing: 'Uložení na stranu',
  materialId: 'Materiál překladu',
};

/** Popisky střešní části typu a vnitřního obložení (Rozhodl Code 49). */
export const ROOF_LABELS: Record<string, string> = {
  mount: 'Montáž',
  seat: 'Rám pod horním lícem latí (mm, ryska)',
  flashing: 'Lemování',
  slopeMin: 'Sklon střechy od (°)',
  slopeMax: 'Sklon střechy do (°)',
  control: 'Ovládání',
  code: 'Rozměrový kód',
  exit: 'Výlez na střechu',
  materialId: 'Materiál obložení',
  thickness: 'Tloušťka obložení (mm)',
};

const opts = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));
export const SHAPE_KINDS = opts([
  ['rect', 'rovná'],
  ['arch', 'půlkruh'],
  ['segment', 'segment'],
  ['slope', 'šikmá'],
  ['round', 'kruh'],
]);
export const REVEAL_KINDS = opts([
  ['straight', 'rovné'],
  ['rebate', 'zalomené (ozub do stěny)'],
  ['splay', 'šikmé'],
]);

const named = (m: Readonly<Record<string, string>>) =>
  Object.entries(m).map(([value, label]) => ({ value, label }));

export const OPTIONS = {
  mount: opts([
    ['standard', 'standardní (nad krytinou)'],
    ['recessed', 'zapuštěná'],
  ]),
  flashing: opts([
    ['profiled', 'na profilovanou krytinu'],
    ['flat', 'na plochou krytinu'],
    ['none', 'bez lemování'],
  ]),
  control: opts([
    ['top', 'madlo nahoře'],
    ['bottom', 'klika dole'],
  ]),
  handle: named(HANDLE_NAMES),
  rosette: named(ROSETTE_NAMES),
  lock: named(LOCK_NAMES),
  high: [
    { value: 'left', label: 'vlevo' },
    { value: 'right', label: 'vpravo' },
  ],
  ref: [
    { value: 'center', label: 'středu stěny' },
    { value: 'exterior', label: 'vnějšího líce' },
    { value: 'core', label: 'líce jádra' },
    { value: 'interior', label: 'vnitřního líce' },
  ],
};

export const PROP_LABELS: Record<string, string> = {
  reference: 'Reference (Pset)',
  product: 'Výrobek',
  lintel: 'Překlad',
  glazing: 'Zasklení',
  thermal: 'Uw (ThermalTransmittance)',
  fire: 'Požární odolnost',
  security: 'Bezpečnostní třída',
  acoustic: 'Akustická třída',
  note: 'Poznámka',
};
