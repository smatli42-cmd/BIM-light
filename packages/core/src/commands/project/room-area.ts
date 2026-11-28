// Příkaz: pravidla plochy místností v projektu (prvky stavby 9, ČSN 73 4301) – hranice světlé výšky
// podkroví, pod kterou se plocha nezapočítá (výchozí 1300 mm, novější předpisy 1200 mm).
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const projectSetRoomAreaRules = defineCommand<{ atticLimit: number }>({
  name: 'project.setRoomAreaRules',
  label: 'Pravidla plochy místností',
  description:
    'Nastaví hranici světlé výšky podkroví (atticLimit, mm): část místnosti pod šikmou střechou se světlou ' +
    'výškou pod hranicí se do plochy nezapočítá (ČSN 73 4301: 1300 mm; daňové / katastrální předpisy ' +
    '1200 mm). Plochy všech místností se přepočítají.',
  group: 'Projekt',
  params: S.object({ atticLimit: S.number('mm (500–2500)') }, ['atticLimit']),
  run(model, p) {
    if (!(p.atticLimit >= 500 && p.atticLimit <= 2500)) fail('invalid', 'Hranice musí být 500–2500 mm');
    return { model: { ...model, project: { ...model.project, roomArea: { atticLimit: p.atticLimit } } } };
  },
});
