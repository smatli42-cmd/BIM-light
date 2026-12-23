// Druhy typů v okně Editor typů (záložky): pořadí, popisky, první typ druhu a druh podle id typu.
// Vyčleněno z TypeEditorDialog.tsx (základ 33).
import { defaultLabelType } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { roofDefaults } from '../../session/roof-defaults.ts';
import { MATERIALS_TAB } from '../../session/material-pick.ts';
import type { Session } from '../../session/session.ts';
import { isLabelTab } from '../label-editor/labels-tab.ts';
import { APPEARANCES_TAB, isAppearanceTab } from './appearance-tab.ts';
import { COVERINGS_TAB } from './covering-tab.ts';
import { BEAMS_TAB, DORMERS_TAB, FOOTINGS_TAB, RAILINGS_TAB, STAIRS_TAB } from './member-types/tabs.ts';

/** Hodnota s.typeEditor pro záložku bez vybraného typu (projekt ještě žádný typ okna nemá). */
export const WINDOWS_TAB = '#okna';
export const SLABS_TAB = '#desky';
export const ROOFS_TAB = '#strechy';

/** Druhy v okně, všechny s velkým náhledem (kostra shell/). */
export type Kind =
  | 'walls'
  | 'slabs'
  | 'footings'
  | 'roofs'
  | 'beams'
  | 'openings'
  | 'dormers'
  | 'stairs'
  | 'railings'
  | 'coverings'
  | 'appearances'
  | 'labels'
  | 'materials';

/** Druhy typů v okně; stěny, desky, střechy a trámy krovu (S4a), ostatní přibudou se svými prvky. */
export const KINDS: [string, string, boolean][] = [
  ['walls', 'Stěny', true],
  ['slabs', 'Desky', true],
  ...(flag('zaklady-typy') ? ([['footings', 'Základy', true]] as [string, string, boolean][]) : []),
  ['roofs', 'Střechy', true],
  ['beams', 'Trámy', true],
  ['openings', 'Okna a dveře', true],
  ['dormers', 'Vikýře', true],
  ['stairs', 'Schodiště', true],
  ['railings', 'Zábradlí', true],
  // Úpravy povrchů (obklad, malba…) a Povrchy (vzhled: barva, šrafa, formát) – Rozhodl Code 24, 25.
  ['coverings', 'Úpravy povrchů', true],
  ['appearances', 'Povrchy', true],
  // Popisky prvků (docs/navrh-editor-popisek.md, P2).
  ['labels', 'Popisky', true],
  ['materials', 'Materiály', true],
];

/** První typ druhu (u desek nosná deska z nástroje Deska, jinak první v seznamu). */
export function firstOf(s: Session, kind: Kind): string | null {
  if (kind === 'openings') return Object.keys(s.model.windowTypes)[0] ?? WINDOWS_TAB;
  if (kind === 'dormers') return Object.keys(s.model.dormerTypes)[0] ?? DORMERS_TAB;
  if (kind === 'footings') return Object.keys(s.model.footingTypes)[0] ?? FOOTINGS_TAB;
  if (kind === 'stairs') return Object.keys(s.model.stairTypes)[0] ?? STAIRS_TAB;
  if (kind === 'railings') return Object.keys(s.model.railingTypes)[0] ?? RAILINGS_TAB;
  if (kind === 'coverings') return Object.keys(s.model.coveringTypes)[0] ?? COVERINGS_TAB;
  if (kind === 'materials') return MATERIALS_TAB;
  if (kind === 'appearances') return APPEARANCES_TAB;
  if (kind === 'labels') return defaultLabelType(s.model.display, 'furniture').id;
  if (kind === 'roofs') return roofDefaults(s).typeId || ROOFS_TAB;
  if (kind === 'beams') return Object.keys(s.model.beamTypes)[0] ?? BEAMS_TAB;
  if (kind === 'walls')
    return s.model.wallTypes[s.wallTypeId] ? s.wallTypeId : (Object.keys(s.model.wallTypes)[0] ?? null);
  return s.model.slabTypes[s.slab.typeId] ? s.slab.typeId : (Object.keys(s.model.slabTypes)[0] ?? SLABS_TAB);
}

export function kindOf(s: Session, id: string): Kind {
  if (isAppearanceTab(id)) return 'appearances';
  if (isLabelTab(s, id)) return 'labels';
  if (id === WINDOWS_TAB || s.model.windowTypes[id]) return 'openings';
  if (id === DORMERS_TAB || s.model.dormerTypes[id]) return 'dormers';
  if (id === FOOTINGS_TAB || s.model.footingTypes[id]) return 'footings';
  if (id === STAIRS_TAB || s.model.stairTypes[id]) return 'stairs';
  if (id === RAILINGS_TAB || s.model.railingTypes[id]) return 'railings';
  if (id === COVERINGS_TAB || s.model.coveringTypes[id]) return 'coverings';
  if (id === MATERIALS_TAB || s.model.materials[id]) return 'materials';
  if (id === ROOFS_TAB) return 'roofs';
  if (id === BEAMS_TAB) return 'beams';
  return id === SLABS_TAB || s.model.slabTypes[id]
    ? 'slabs'
    : s.model.beamTypes[id]
      ? 'beams'
      : s.model.roofTypes[id]
        ? 'roofs'
        : 'walls';
}
