// Kopie typu úpravy povrchu (i rovnou pro vybrané místnosti) a vyčištění nepoužitých typů
// (docs/maketa-editor-typu-ostatni.md, část 1 – stejně jako u stěn, trámů a zábradlí; Revit Purge Unused).
import { coveringTypeUsage, replaceCoveringType, roomUsesCoveringType } from '../../covering/usage.ts';
import type { Id } from '../../ids/index.ts';
import { putRooms } from '../../model/update.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { coveringTypeOf } from './type.ts';

export const coveringTypeDuplicate = defineCommand<{ typeId: Id; name?: string; roomIds?: Id[] }>({
  name: 'coveringType.duplicate',
  label: 'Kopie typu úpravy povrchu',
  description:
    'Zkopíruje typ úpravy (bez odkazu na knihovnu) pod novým názvem; vrací id kopie. roomIds = místnosti, ' +
    'které typ používají a rovnou přejdou na kopii („upravit jen kopii“) na všech plochách, kde ho mají.',
  group: 'Povrchy',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      roomIds: { type: 'array', items: S.id, description: 'místnosti, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const { source: _s, ...t } = coveringTypeOf(model, p.typeId);
    const copy = { ...t, id: ctx.newId(), name: p.name?.trim() || `${t.name} (kopie)` };
    const rooms = (p.roomIds ?? []).map((id) => {
      const room = model.rooms[id] ?? fail('not-found', `Místnost ${id} neexistuje`);
      if (!roomUsesCoveringType(room.coverings, t.id))
        fail('invalid-params', `Místnost ${room.number} typ „${t.name}“ nepoužívá`);
      return replaceCoveringType(room, t.id, copy.id);
    });
    const m = { ...model, coveringTypes: { ...model.coveringTypes, [copy.id]: copy } };
    return { model: rooms.length ? putRooms(m, rooms) : m, created: [copy.id] };
  },
});

export const coveringTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'coveringType.purgeUnused',
  label: 'Vyčistit nepoužité typy úprav',
  description:
    'Smaže typy úprav povrchů, které nemá žádná místnost (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: 'Povrchy',
  params: S.object({}, []),
  run: (m) => ({
    model: { ...m, coveringTypes: keptTypes(m.coveringTypes, (id) => coveringTypeUsage(m, id) > 0) },
  }),
});
