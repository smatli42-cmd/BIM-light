// Položky kresby místnosti (návrh nastavení zobrazení 2.2, 2.6). Razítko místnosti doplní etapa NZ6.
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const ROOM_ITEMS = [
  {
    key: 'room.tagLeader',
    kind: 'room',
    group: 'Místnosti',
    label: 'Odkaz popisky místnosti',
    description:
      'Půdorys: odkazová čára od razítka místnosti (posunutého vedle malé místnosti) do místnosti, rovná ' +
      'nebo lomená, na konci tečka / šipka. Zapíná se u místnosti (room.setTagLeader); tady jde hromadně skrýt.',
    views: ['plan'],
    defaults: ALWAYS,
    quick: true,
  },
  {
    key: 'room.heightLine',
    kind: 'room',
    group: 'Místnosti',
    label: 'Čára světlé výšky 1,30 m',
    description: 'Půdorys podkroví: hranice světlé výšky 1,30 m pod šikmou střechou (ČSN 73 4301).',
    views: ['plan'],
    line: 'boundary',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
