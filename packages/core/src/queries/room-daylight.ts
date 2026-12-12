// Dotaz pro AI: osvětlení místností (návrh střešních oken E4) – podlahová plocha, plocha zasklení oken
// ve stěnách a ve střeše a podíl; varování pod 1/10 (česká praxe pro obytné místnosti).
import { S } from '../commands/schema.ts';
import { areaM2 } from '../room/queries.ts';
import { DAYLIGHT_MIN, roomDaylight } from '../room/daylight.ts';
import { defineQuery } from './types.ts';

export const roomDaylightQuery = defineQuery<{ storeyId?: string }, unknown>({
  name: 'room.daylight',
  label: 'Osvětlení místností',
  description:
    'Místnosti: number, name, floorArea (m², celý půdorys), wallGlass a roofGlass (m² skla oken ve stěnách ' +
    'na hranici místnosti a střešních oken nad ní), ratio (zasklení / podlaha), low = podíl pod 1/10 ' +
    '(obytná místnost by měla mít zasklení aspoň 1/10 podlahy). Volitelně jen podlaží storeyId.',
  group: 'Místnost',
  params: S.object({ storeyId: S.id }, []),
  run: (m, p) =>
    roomDaylight(m, p.storeyId).map((d) => ({
      id: d.roomId,
      number: m.rooms[d.roomId]?.number ?? '',
      name: m.rooms[d.roomId]?.name ?? '',
      floorArea: areaM2(d.floorArea),
      wallGlass: areaM2(d.wallGlass),
      roofGlass: areaM2(d.roofGlass),
      ratio: Math.round(d.ratio * 1000) / 1000,
      low: d.ratio < DAYLIGHT_MIN,
    })),
});
