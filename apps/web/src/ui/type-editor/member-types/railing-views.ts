// Zábradlí v Editoru typů: seznam, kusy a pohledy (docs/maketa-editor-typu-ostatni.md 2.5).
import { allRailings, type Id, type Model, type RailingType } from '@bim-light/core';
import {
  cutPicture,
  elevationPicture,
  railingThumb,
  solidPicture,
  stairPicture,
} from '../../railing-picture/index.ts';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import { railingRow } from './railing-fields.ts';

export const pieces = (m: Model, id: Id): Id[] =>
  allRailings(m).flatMap((r) => (r.typeId === id ? [r.id] : []));

export function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.railingTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: RailingType) => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: pieces(m, t.id).length },
    ...{ size: railingRow(t), thumb: railingThumb(t) },
  });
  return [{ id: 'railings', title: 'Zábradlí', chip: '', rows: types.map(row) }];
}

export function views(m: Model, id: Id): TypeView[] {
  const t = m.railingTypes[id];
  if (!t) return [];
  return [
    { id: 'po', label: 'Pohled', draw: (z) => elevationPicture(t, z) },
    { id: 're', label: 'Řez', draw: (z) => cutPicture(t, z) },
    { id: 'sch', label: 'Na schodech', draw: (z) => stairPicture(t, z) },
    { id: 'd3', label: '3D', draw: (z) => solidPicture(t, z) },
  ];
}
