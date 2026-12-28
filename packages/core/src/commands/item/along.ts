// Předmět u stěny z příkazu (docs/navrh-zarizovaci-predmety.md kap. 6): vložení s mírou na osu (`along`) a uchycení
// kusu, který v projektu už stojí. Myš volá tytéž příkazy.
import { attachTarget } from '../../fixture/attach.ts';
import { alongSpot, type AlongParam } from '../../fixture/along.ts';
import { isWallFixture } from '../../fixture/kind.ts';
import { fixtureAt } from '../../fixture/place.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Item } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, itemOf, putItem } from './shared.ts';

export const ALONG_SCHEMA: JsonSchema = {
  ...S.object(
    {
      wall: S.id,
      from: {
        type: 'string',
        description:
          'od čeho se měří: left / right = roh (nebo konec zdi) vlevo / vpravo při pohledu na stěnu z místnosti; id ' +
          'zařizovacího předmětu = jeho osa; id vany, sprchy, zástěny, skříně nebo jiného nábytku = jeho bližší kraj; id stěny = roh s ní',
      },
      axis: S.number('vzdálenost osy předmětu od toho místa (mm)', { exclusiveMinimum: 0 }),
      side: S.enumOf(
        ['left', 'right'],
        'na kterou stranu od souseda (při pohledu na stěnu); chybí = kam se předmět vejde',
      ),
      face: S.enumOf(
        ['ref', 'opp'],
        'líc stěny; chybí = na straně bodu point, souseda, nebo jediný líc v místnosti',
      ),
      turn: {
        type: 'number',
        enum: [0, 90, 180, 270],
        description: 'pootočení na místě (°), 0 = zády ke stěně; pootočený předmět stojí volně',
      },
    },
    ['wall', 'from', 'axis'],
  ),
  description:
    'zařizovací předmět zády ke stěně, místo podle míry na jeho osu (volná místa a osy sousedů vypíše ' +
    'item.wallSpots); předmět je na stěnu uchycený a jde s ní',
};

/** Předmět na místě podle `along`; špatně zadané místo = chyba, která říká, co zadat. */
export function itemAlong(m: Model, it: Item, p: AlongParam, at?: Vec2): Item {
  if (!isWallFixture(m, it))
    fail(
      'invalid-params',
      'along: ke stěně se takhle vkládá umyvadlo, WC, vana, sprcha, zástěna, baterie na stěnu, radiátor a vlastní zařizovací předmět; ostatní mají mount',
    );
  const r = alongSpot(m, it, p, at);
  return 'why' in r ? fail('invalid-params', r.why) : fixtureAt(m, it, r.spot);
}

interface AttachParams {
  itemId: Id;
  along?: AlongParam;
}

export const itemAttachToWall = defineCommand<AttachParams>({
  name: 'item.attachToWall',
  label: 'Uchytit ke stěně',
  description:
    'Uchytí zařizovací předmět itemId, který stojí volně, zády na stěnu za ním (do 300 mm); předmět k ní dosedne, ' +
    'srovná se s ní a dál jde s ní. Je-li stěna dál, příkaz řekne proč to nejde. along = místo podle míry na osu ' +
    '(jako v item.place), i na jiné stěně a pro předmět, který už uchycený je. Uvolní ho item.update › mount { kind: "free" }.',
  group: GROUP,
  params: S.object({ itemId: S.id, along: ALONG_SCHEMA }, ['itemId']),
  run(model, p) {
    const it = itemOf(model, p.itemId);
    if (p.along) return { model: putItem(model, itemAlong(model, it, p.along)) };
    const r = attachTarget(model, it);
    if ('why' in r) return fail('invalid', r.why);
    return { model: putItem(model, fixtureAt(model, it, { ...r.hit, turn: 0 })) };
  },
});
