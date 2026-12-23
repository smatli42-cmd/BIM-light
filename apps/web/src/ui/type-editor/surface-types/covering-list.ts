// Seznam úprav povrchů a pohledy náhledu (docs/maketa-editor-typu-ostatni.md 2.8). Skupiny podle místa, kam úprava
// patří; náhled ve skutečných barvách kreslí stejný spárořez jako výkres a 3D.
import {
  coveringTypeUsage,
  type CoveringKind,
  type CoveringType,
  type Id,
  type Model,
} from '@bim-light/core';
import {
  areaPicture,
  axoPicture,
  coveringLook,
  elevationPicture,
  lookThumb,
  PLACE_OF,
  sectionPicture,
} from '../../surface-picture/index.ts';
import type { TypeGroup, TypeRow, TypeView } from '../shell/types.ts';
import { bondOf, jointText, sizeOf } from './look-text.ts';

export const KIND_NAMES: Readonly<Record<CoveringKind, string>> = {
  paint: 'malba',
  plaster: 'omítka',
  skim: 'stěrka',
  tiling: 'obklad',
  'floor-tiles': 'dlažba',
  flooring: 'podlahovina',
  ceiling: 'podhled',
  skirting: 'sokl',
};

const GROUPS: readonly (readonly [string, readonly CoveringKind[]])[] = [
  ['Stěny', ['tiling', 'paint', 'plaster', 'skim']],
  ['Podlahy', ['floor-tiles', 'flooring', 'skirting']],
  ['Stropy', ['ceiling']],
];

/** „obklad · spára 2“, „sokl · výška 80“, „podhled · profil 24“, „malba“. */
function subOf(m: Model, t: CoveringType): string {
  const l = coveringLook(m, t);
  const extra =
    t.kind === 'skirting' && l.tile ? `výška ${Math.round(l.tile.height)}` : l.tile ? jointText(l) : '';
  return [KIND_NAMES[t.kind], extra].filter(Boolean).join(' · ');
}

const rowOf = (m: Model, t: CoveringType): TypeRow => ({
  id: t.id,
  name: t.name,
  size: subOf(m, t),
  count: coveringTypeUsage(m, t.id),
  thumb: lookThumb(coveringLook(m, t)),
});

const byName = (a: CoveringType, b: CoveringType) => a.name.localeCompare(b.name, 'cs', { numeric: true });

export const coveringGroups = (m: Model): TypeGroup[] =>
  GROUPS.map(([title, kinds]) => ({
    id: title,
    title,
    chip: '',
    sum: '',
    rows: kinds.flatMap((k) =>
      Object.values(m.coveringTypes)
        .filter((t) => t.kind === k)
        .sort(byName)
        .map((t) => rowOf(m, t)),
    ),
  }));

export function coveringViews(m: Model, id: Id): TypeView[] {
  const t = m.coveringTypes[id];
  if (!t) return [];
  const l = coveringLook(m, t);
  const place = PLACE_OF[t.kind];
  return [
    { id: 'pl', label: 'Plocha', draw: (size) => areaPicture(l, size) },
    { id: 're', label: 'Řez', draw: (size) => sectionPicture(l, place, size) },
    { id: 'po', label: 'Pohled', draw: (size) => elevationPicture(l, place, t.align ?? 'corner', size) },
    { id: 'd3', label: '3D', turns: true, draw: (size, _o, turn) => axoPicture(l, place, size, turn) },
  ];
}

/** Souhrn povrchu: „Obklad 300 × 600 · spára 2“. */
export function lookSum(m: Model, t: CoveringType, name: string | undefined): string {
  const l = coveringLook(m, t);
  return [name ?? 'barva materiálu', l.tile ? jointText(l) : ''].filter(Boolean).join(' · ');
}

export const tileText = (m: Model, t: CoveringType) => {
  const l = coveringLook(m, t);
  return { look: l, size: sizeOf(l), joint: jointText(l), bond: bondOf(l) };
};
