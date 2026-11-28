// Dotaz pro AI: dočasné skrytí / izolace v okně (půdorys, řez, 3D pohled) – co je skryté a co izolované.
import { S } from '../commands/schema.ts';
import { temporaryOf } from '../commands/view/temporary.ts';
import { defineQuery } from './types.ts';

export const viewTemporary = defineQuery<{ viewId: string }, unknown>({
  name: 'view.temporary',
  label: 'Dočasné skrytí v okně',
  description:
    'Dočasný stav pohledu (půdorys, řez nebo 3D): mode „hide“ (prvky skryté), „isolate“ (vidět jen ' +
    'tyto prvky) nebo null (vše podle stylu a vrstev); elements = id a kategorie každého prvku.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    const t = temporaryOf(m, p.viewId);
    return {
      viewId: p.viewId,
      mode: t?.mode ?? null,
      elements: (t?.elementIds ?? []).map((id) => ({
        id,
        category: m.elements[id]?.category ?? (m.rooms[id] ? 'room' : 'opening'),
      })),
    };
  },
});
