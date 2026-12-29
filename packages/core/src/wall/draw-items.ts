// Položky kresby stěny (návrh nastavení zobrazení 2.2, 2.6): šablona vrstvených konstrukcí (obrys řezu, vrstvy,
// jádro, šrafa, skladba; layered/items.ts), čáry mimo rovinu řezu a značka referenční čáry.
import { layeredItems } from '../layered/items.ts';
import { ALWAYS, NEVER, type DrawItem } from '../style/items/types.ts';

export const WALL_ITEMS = [
  ...layeredItems('wall', { group: 'Stěny', of: 'stěny', views: ['plan', 'section'] }),
  {
    key: 'wall.above',
    kind: 'wall',
    group: 'Stěny',
    label: 'Stěna nad rovinou řezu',
    description: 'Půdorys: obrys stěny, která leží celá nad rovinou řezu (i část stěny pod střechou).',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'wall.below',
    kind: 'wall',
    group: 'Stěny',
    label: 'Stěna pod rovinou řezu',
    description: 'Půdorys: obrys stěny, která leží celá pod rovinou řezu (nízká zídka) – viditelná hrana.',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'wall.refLine',
    kind: 'wall',
    group: 'Stěny',
    label: 'Značka referenční čáry',
    description:
      'Půdorys: tenká čára po referenční čáře stěny. Zapíná se ve stylu (style.setWallDrawing, refLine); ' +
      'tady se nastavuje její pero a typ čáry.',
    views: ['plan'],
    line: 'axis',
    defaults: ALWAYS,
  },
  {
    key: 'wall.sectionTag',
    kind: 'wall',
    group: 'Stěny',
    label: 'Značka typu stěny v řezu',
    description:
      'Řez: značka typu (S1) u každé řezané stěny, stejný typ popisky jako v půdorysu – vedle líce, u kterého ' +
      'stojí značka v půdorysu. Patří do vrstvy Popisky; jde táhnout. Výchozí vypnutá.',
    views: ['section'],
    defaults: NEVER,
    quick: true,
  },
  {
    key: 'wall.surfacePattern',
    kind: 'wall',
    group: 'Stěny',
    label: 'Povrchová šrafa líce',
    description:
      'Pohled a řez za rovinou: povrchová šrafa materiálu krajní vrstvy na líci natočeném k divákovi (prkna, ' +
      'cihelný obklad) ve skutečných mm (navrh-povrchove-srafy). Pero a barvu dává povrch, dokud je nenastaví položka.',
    views: ['section', 'elevation'],
    line: 'layer',
    colorFrom: 'barva povrchu',
    defaults: ALWAYS,
    alsoIn: ['Šrafy'],
  },
  {
    key: 'wall.coping',
    kind: 'wall',
    group: 'Stěny',
    label: 'Oplechování koruny',
    description:
      'Půdorys: obrys oplechování koruny stěny (atika ploché střechy) s přesahy za líce – výkres střechy ' +
      '(navrh-plocha-strecha 4, P2).',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
