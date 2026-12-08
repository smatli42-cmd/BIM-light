// Dotaz pro AI a info box (rozhodnutí uživatele 2026-12-08, skladba × úprava povrchu): upozornění, kde je
// omítka nebo dlažba zadaná dvakrát – ve skladbě (vrstva s tloušťkou) i jako úprava povrchu. Nic nemění.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { allFinishWarnings, finishWarnings, type FinishWarning } from '../covering/finish-check.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

export const coveringFinishCheck = defineQuery<{ roomId?: Id; storeyId?: Id }, FinishWarning[]>({
  name: 'covering.finishCheck',
  label: 'Kontrola skladba × úprava povrchu',
  description:
    'Upozornění (ne chyby) skladba × úprava povrchu po místnostech: plaster-twice = úprava „štuková / ' +
    'dekorativní omítka“ na líci stěny, jejíž skladba už má na téže straně dokončovací vrstvu z omítky ' +
    '(wallId, side); floor-no-slab = dlažba / podlahovina bez desky podlahy; floor-no-top = skladba podlahy ' +
    'nemá nášlapnou vrstvu (horní vrstva s funkcí finish); floor-material = materiál úpravy se liší od ' +
    'nášlapné vrstvy. Každé má roomId, place, typeId a text message. Volitelně jen roomId nebo storeyId.',
  group: 'Povrchy',
  params: S.object({ roomId: S.id, storeyId: S.id }, []),
  run(m, p) {
    if (!p.roomId) return allFinishWarnings(m, p.storeyId);
    return finishWarnings(m, m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`));
  },
});
