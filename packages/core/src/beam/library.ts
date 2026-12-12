// Výchozí knihovna průřezů trámů (vymyšlená data podle běžné tesařské praxe, rozhodnutí 11 – Krovy):
// typ = průřez + materiál rostlé dřevo C24. Projekt dostane kopie s odkazem na původ (základ 21); id jsou
// stabilní kvůli migraci a scénám. Výchozí typ podle role: krokev 80/160, pozednice 140/140, vaznice
// 160/200, sloupek 140/140, kleština 60/160, pásek 120/120, nárožní a úžlabní krokev 100/200.
import type { Material } from '../material/types.ts';
import type { BeamRole, BeamType } from './types.ts';
import { RECT_PROFILE } from './profile.ts';

export const BEAM_LIBRARY_ID = 'bim-light-beams';
export const TIMBER_MATERIAL_ID = 'mat-timber-c24';

/** Rostlé dřevo pevnostní třídy C24 (ČSN EN 338) – nosné prvky krovu. */
export const TIMBER_C24: Material = {
  id: TIMBER_MATERIAL_ID,
  name: 'Dřevo – rostlé C24',
  category: 'Dřevo',
  color: '#c49a5c',
  hatchId: 'hatch.drevo',
  hatchPen: 1,
  lineColor: null,
  fillColor: null,
  transparent3D: false,
  joinLevelId: null,
  lambda: 0.18,
  density: 420,
  heatCapacity: 2510,
  mu: 157,
  appearanceId: 'povrch.drevo-c24',
  note: 'Konstrukční řezivo pevnostní třídy C24 (ČSN EN 338)',
  source: { libraryId: BEAM_LIBRARY_ID, itemId: TIMBER_MATERIAL_ID, version: 1 },
};

/** Průřezy [šířka, výška] v mm, seřazené podle plochy. */
const SECTIONS: readonly (readonly [number, number])[] = [
  [60, 160],
  [80, 160],
  [80, 180],
  [100, 100],
  [100, 200],
  [120, 120],
  [120, 160],
  [140, 140],
  [140, 180],
  [160, 160],
  [160, 200],
  [180, 240],
];

export const beamTypeId = (w: number, h: number): string => `beam-type-${w}x${h}`;

export const BEAM_TYPE_LIBRARY: readonly BeamType[] = SECTIONS.map(([w, h], i) => ({
  id: beamTypeId(w, h),
  name: `${w}/${h} C24`,
  mark: `T${i + 1}`,
  width: w,
  height: h,
  profile: RECT_PROFILE,
  materialId: TIMBER_MATERIAL_ID,
  source: { libraryId: BEAM_LIBRARY_ID, itemId: `${w}x${h}`, version: 1 },
}));

/** Výchozí průřez podle role (tesařská praxe u vaznicové soustavy rodinného domu). */
export const DEFAULT_BEAM_TYPE: Readonly<Record<BeamRole, string>> = {
  rafter: beamTypeId(80, 160),
  wallplate: beamTypeId(140, 140),
  purlin: beamTypeId(160, 200),
  post: beamTypeId(140, 140),
  collar: beamTypeId(60, 160),
  brace: beamTypeId(120, 120),
  hip: beamTypeId(100, 200),
  valley: beamTypeId(100, 200),
  trimmer: beamTypeId(80, 160),
  collarBeam: beamTypeId(120, 160),
  strut: beamTypeId(140, 140),
  beam: beamTypeId(100, 100),
};
