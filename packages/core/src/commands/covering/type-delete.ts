// Smazání typu úpravy povrchu (prvky stavby 9): nepoužitý typ se smaže hned, používaný jen s náhradou –
// jiný typ, nebo výslovně null = plochy zůstanou bez úpravy (zóny zůstanou). Jako smazání materiálu.
import { COVERING_KIND_LABELS, COVERING_KIND_PLACES } from '../../covering/types.ts';
import { coveringTypePlaces, coveringTypeUsage, replaceCoveringType } from '../../covering/usage.ts';
import type { Id } from '../../ids/index.ts';
import { putRooms } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { coveringTypeOf } from './type.ts';

const PLACE = { wall: 'stěnu', floor: 'podlahu', ceiling: 'strop' } as const;

export const coveringTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id | null }>({
  name: 'coveringType.delete',
  label: 'Smazat typ úpravy povrchu',
  description:
    'Smaže typ úpravy. Používaný typ (coveringType.list › used > 0) jen s náhradou replacementId: id jiného ' +
    'typu, který patří na stejná místa (stěna / podlaha / strop), nebo null = plochy zůstanou bez úpravy ' +
    '(zóny zůstanou).',
  group: 'Povrchy',
  params: S.object(
    {
      typeId: S.id,
      replacementId: {
        oneOf: [S.id, { type: 'null' }],
        description: 'náhrada v místnostech; null = bez úpravy',
      },
    },
    ['typeId'],
  ),
  run(model, p) {
    coveringTypeOf(model, p.typeId);
    const used = coveringTypeUsage(model, p.typeId);
    if (used > 0 && p.replacementId === undefined)
      fail('invalid', `Typ používá ${used} místností – zadejte náhradu (replacementId, null = bez úpravy)`);
    const by = p.replacementId ?? null;
    if (by === p.typeId) fail('invalid', 'Náhrada nesmí být mazaný typ');
    if (by) {
      const kind = coveringTypeOf(model, by).kind;
      const bad = [...coveringTypePlaces(model, p.typeId)].filter(
        (x) => !COVERING_KIND_PLACES[kind].includes(x),
      );
      if (bad.length)
        fail(
          'invalid',
          `Náhrada (${COVERING_KIND_LABELS[kind]}) nepatří na ${bad.map((x) => PLACE[x]).join(', ')} – vyberte jiný typ`,
        );
    }
    const { [p.typeId]: _gone, ...rest } = model.coveringTypes;
    const rooms = Object.values(model.rooms).map((r) => replaceCoveringType(r, p.typeId, by));
    return { model: putRooms({ ...model, coveringTypes: rest }, rooms) };
  },
});
