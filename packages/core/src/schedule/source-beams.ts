// Zdroj výkazu „trámy“ (S4a, základ 8): jeden řádek = jeden trám krovu; role, typ (značka, průřez,
// materiál), délka řeziva, objem tělesa po zakončení konců a hmotnost (K3 – profily). S4d: pozice prvku a délka kusu (Kusovník krovu).
import { isExcluded } from '../group/excluded.ts';
import { beamCutLength, beamMass, beamSection, beamVolume } from '../beam/geometry.ts';
import { profileLabel } from '../beam/profile.ts';
import { groupNameOf } from './source-groups.ts';
import { allBeams } from '../beam/queries.ts';
import { beamPosition, pieceLength } from '../beam/positions.ts';
import { BEAM_ROLE_NAMES, type Beam } from '../beam/types.ts';
import type { Model } from '../model/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef } from './types.ts';

function filteredBeams(m: Model, def: ScheduleDef): Beam[] {
  const f = def.filter;
  return allBeams(m).filter(
    (b) =>
      !isExcluded(m, b.id) &&
      (!f.storeyIds.length || f.storeyIds.includes(b.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(b.status)) &&
      (f.variants === 'all' || b.variant.kind === 'main'),
  );
}

export const BEAMS_SOURCE: ScheduleSourceDef = {
  label: 'Trámy krovu',
  fields: [
    num('position', 'Poz.', '', 0, false),
    text('role', 'Prvek'),
    text('mark', 'Značka'),
    text('type', 'Typ'),
    text('section', 'Průřez'),
    text('material', 'Materiál'),
    text('storey', 'Podlaží'),
    text('group', 'Skupina'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    num('pieceLength', 'Délka kusu', 'm', 2, false),
    num('length', 'Délka', 'm', 2),
    num('volume', 'Objem', 'm³', 3),
    num('mass', 'Hmotnost', 'kg', 1),
    num('count', 'Počet', 'ks', 0),
  ],
  rows: (m, def) =>
    filteredBeams(m, def).map((b) => {
      const s = beamSection(m, b);
      return {
        position: beamPosition(m, b.id),
        role: BEAM_ROLE_NAMES[b.role],
        mark: s.type?.mark ?? '',
        type: s.type?.name ?? '',
        section: profileLabel(s.type?.profile, s.width, s.height),
        material: (s.type && m.materials[s.type.materialId]?.name) ?? '',
        storey: m.storeys[b.storeyId]?.name ?? '',
        group: groupNameOf(m, b.id),
        status: STATUS_LABELS[b.status],
        variant: variantLabel(m, b),
        pieceLength: pieceLength(m, b) / 1000,
        length: beamCutLength(m, b) / 1000,
        volume: beamVolume(m, b) / 1e9,
        mass: beamMass(m, b),
        count: 1,
      };
    }),
};
