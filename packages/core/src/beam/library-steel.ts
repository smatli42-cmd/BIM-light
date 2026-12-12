// Vzorové ocelové profily knihovny trámů (K3; vymyšlená knihovna, rozměry podle norem: IPE – ČSN EN 10365,
// jekl – ČSN EN 10219-2, U (UPN) – ČSN EN 10365, L – ČSN EN 10056-1). Materiál ocel S235 (ČSN EN 10025-2),
// šrafa Kovy (ČSN 01 3420); v hrubé a střední podrobnosti se řez vyčerní (beam/csn.ts). Stabilní id (migrace).
import type { Material } from '../material/types.ts';
import type { BeamProfile } from './profile.ts';
import type { BeamType } from './types.ts';

export const STEEL_MATERIAL_ID = 'mat-steel-s235';
export const STEEL_HATCH_ID = 'hatch.kovy';

export const STEEL_S235: Material = {
  id: STEEL_MATERIAL_ID,
  name: 'Ocel S235',
  category: 'Kov',
  color: '#6f7c87',
  hatchId: STEEL_HATCH_ID,
  hatchPen: 1,
  lineColor: null,
  fillColor: null,
  transparent3D: false,
  joinLevelId: null,
  lambda: 50,
  density: 7850,
  heatCapacity: 440,
  mu: null,
  appearanceId: 'povrch.ocel',
  note: 'Konstrukční ocel S235 (ČSN EN 10025-2)',
  source: { libraryId: 'bim-light-beams', itemId: STEEL_MATERIAL_ID, version: 1 },
};

const STEEL: readonly (readonly [string, string, number, number, BeamProfile])[] = [
  ['ipe-160', 'IPE 160', 82, 160, { kind: 'ipe', tw: 5, tf: 7.4 }],
  ['ipe-200', 'IPE 200', 100, 200, { kind: 'ipe', tw: 5.6, tf: 8.5 }],
  ['rhs-100-5', 'Jekl 100/100/5', 100, 100, { kind: 'rhs', t: 5 }],
  ['rhs-120-80-5', 'Jekl 120/80/5', 80, 120, { kind: 'rhs', t: 5 }],
  ['upn-120', 'U 120', 55, 120, { kind: 'u', tw: 7, tf: 9 }],
  ['l-60-6', 'L 60×60×6', 60, 60, { kind: 'l', t: 6 }],
];

export const steelTypeId = (key: string): string => `beam-type-${key}`;

export const STEEL_TYPE_LIBRARY: readonly BeamType[] = STEEL.map(([key, name, w, h, profile], i) => ({
  id: steelTypeId(key),
  name,
  mark: `O${i + 1}`,
  width: w,
  height: h,
  profile,
  materialId: STEEL_MATERIAL_ID,
  source: { libraryId: 'bim-light-beams', itemId: key, version: 1 },
}));
