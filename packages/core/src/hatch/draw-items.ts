// Šrafy v okně Nastavení zobrazení (pokyn uživatele 13. 12., Revit V/G › Cut Patterns / Surface Patterns):
// dvě hlavní položky skupiny Šrafy, které platí pro všechny prvky. Povrchové šrafy po kategoriích (stěny,
// desky, střechy) zůstávají položkami svých druhů a skupina Šrafy je ukazuje také (`alsoIn`).
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const HATCH_GROUP = 'Šrafy';

export const HATCH_ITEMS = [
  {
    key: 'hatch.cut',
    // Šrafy řezu kreslí stěny, desky, střechy, trámy i schodiště; druh je jen kvůli katalogu (náhled stěn).
    kind: 'wall',
    group: HATCH_GROUP,
    label: 'Šrafy řezu',
    description:
      'Půdorys a řez: čáry šrafy materiálu v řezaných konstrukcích (zdivo, beton, izolace) u všech prvků. ' +
      'Skrytá = jen obrys a výplň řezu (Revit V/G › Cut Patterns).',
    views: ['plan', 'section'],
    defaults: ALWAYS,
  },
  {
    key: 'hatch.surface',
    kind: 'wall',
    group: HATCH_GROUP,
    label: 'Povrchové šrafy',
    description:
      'Půdorys, řez a pohled: vzor povrchu ve skutečných mm (dlažba terasy, obklad, krytina) u všech prvků; ' +
      'po kategoriích níže (Revit V/G › Surface Patterns).',
    views: ['plan', 'section', 'elevation'],
    defaults: ALWAYS,
  },
  {
    key: 'hatch.finish',
    kind: 'wall',
    group: HATCH_GROUP,
    label: 'Spárořez',
    description:
      'Půdorys, řez, výkres obkladu a 3D: spárořez dlažby a obkladu z úprav povrchů místností (připomínky ' +
      'uživatele 13. 12.). Plocha úpravy (barva, zóny) zůstane – tu řídí vrstva Úpravy povrchů.',
    views: ['plan', 'elevation'],
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];

/** Položka spárořezu úprav povrchů (řídí ji i vrstva Šrafy › Spárořez). */
export const FINISH_ITEM_KEY = 'hatch.finish';

/** Položky povrchových šraf po druzích: řídí je i hlavní položka a vrstva Povrchové šrafy. */
export const SURFACE_PATTERN_ITEM_KEYS: ReadonlySet<string> = new Set([
  'wall.surfacePattern',
  'slab.surfacePattern',
  'roof.surfacePattern',
]);
