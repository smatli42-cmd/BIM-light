// Trámy v Editoru typů: seznam podle materiálu průřezu, kusy a pohledy (docs/maketa-editor-typu-ostatni.md 2.4).
import { beamTypeHolders, isSteelProfile, type BeamType, type Id, type Model } from '@bim-light/core';
import { memberPicture } from '../../beam-panel/picture.ts';
import { endsPicture, sectionPicture, sectionThumb, solidPicture } from '../../beam-picture/index.ts';
import type { TypeGroup, TypeRow, TypeView } from '../shell/types.ts';
import { materialText, sizeText } from './beam-fields.ts';

const isSteel = (m: Model, t: BeamType) =>
  isSteelProfile(t.profile) || m.materials[t.materialId]?.category === 'Kov';
const isWood = (m: Model, t: BeamType) =>
  !isSteelProfile(t.profile) && m.materials[t.materialId]?.category === 'Dřevo';

const GROUPS: readonly (readonly [string, string, (m: Model, t: BeamType) => boolean])[] = [
  ['wood', 'Dřevěné', isWood],
  ['steel', 'Ocelové', isSteel],
  ['other', 'Ostatní', (m, t) => !isWood(m, t) && !isSteel(m, t)],
];

export const pieces = (m: Model, id: Id) => beamTypeHolders(m, id).beams;

/** „nastavení krovu a 2 sloupky schodišť“. */
export function holders(m: Model, id: Id): string {
  const { frames, stairPosts: n } = beamTypeHolders(m, id);
  const posts = n === 1 ? '1 sloupek schodiště' : `${n} ${n < 5 ? 'sloupky' : 'sloupků'} schodišť`;
  return [frames.length ? 'nastavení krovu' : '', n ? posts : ''].filter(Boolean).join(' a ');
}

export function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.beamTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: BeamType): TypeRow => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: pieces(m, t.id).length },
    size: `${sizeText(t)} mm · ${materialText(m, t)}`,
    thumb: sectionThumb(t),
  });
  return GROUPS.map(([id, title, own]) => ({
    ...{ id, title, chip: '' },
    rows: types.filter((t) => own(m, t)).map(row),
  }));
}

/** Klik kamkoli do stavby patří poli prvku krovu. */
const asRole = (svg: string) =>
  svg.replace(/^(<svg[^>]*>)([\s\S]*)<\/svg>$/, '$1<g data-d="role">$2</g></svg>');

export function views(m: Model, id: Id): TypeView[] {
  const t = m.beamTypes[id];
  if (!t) return [];
  const sec = [t.width, t.height] as const;
  return [
    { id: 'pr', label: 'Průřez', draw: (z) => sectionPicture(m, t, z) },
    { id: 'zb', label: 'Z boku', draw: (z) => endsPicture(m, t, z) },
    {
      ...{ id: 'kr', label: 'V krovu' },
      draw: ({ w, h }) => asRole(memberPicture(t.role ?? 'beam', w, h, { sec, slope: 40, pad: 34 })),
    },
    { id: 'd3', label: '3D', draw: (z) => solidPicture(t, z) },
  ];
}
