// Testovací scéna – záznam kroků po pádu programu (docs/STAV-odolnost.md): malý dům, ve kterém jde udělat pár kroků
// a pak stránku násilně ukončit. Vymyšlená data.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const CRASH_LOG: Sample = {
  key: 'zaznam-padu',
  title: 'Záznam po pádu – na čem program skončil',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Jedna místnost 5 × 4 m. Zkus: 1) Posuň stěnu nebo nakresli další. 2) Do adresy téže karty napiš ' +
    'chrome://kill a potvrď – stránka spadne. 3) Otevři znovu tuto ukázku. Nahoře se ukáže „Program minule ' +
    'skončil nečekaně“ s posledním krokem a tlačítkem Uložit záznam. Po běžném zavření nebo obnovení se neukáže.',
  build(c) {
    const storeyId = Object.keys(c.model.storeys)[0] ?? '';
    const corners = [vec(0, 0), vec(5000, 0), vec(5000, 4000), vec(0, 4000)];
    corners.forEach((start, i) => {
      const path = { kind: 'line', start, end: corners[(i + 1) % corners.length] };
      c.run('wall.create', { storeyId, typeId: c.type('Příčka 125'), path, autoConnect: true });
    });
  },
};
