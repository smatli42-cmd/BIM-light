// Položky kresby desky v půdorysu (návrh nastavení zobrazení 2.2, 2.6). Vrstvy a šrafu v řezu doplní NZ4.
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const SLAB_ITEMS = [
  {
    key: 'slab.cut',
    kind: 'slab',
    group: 'Desky',
    label: 'Deska v rovině řezu',
    description: 'Půdorys: obrys desky, kterou protíná rovina řezu.',
    views: ['plan'],
    line: 'cut',
    defaults: ALWAYS,
  },
  {
    key: 'slab.below',
    kind: 'slab',
    group: 'Desky',
    label: 'Deska pod rovinou řezu',
    description: 'Půdorys: obrys desky pod rovinou řezu (podlaha) – viditelná hrana.',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'slab.above',
    kind: 'slab',
    group: 'Desky',
    label: 'Deska nad rovinou řezu',
    description: 'Půdorys: obrys desky nad rovinou řezu (strop, podhled).',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'slab.surfacePattern',
    kind: 'slab',
    group: 'Desky',
    label: 'Povrchová šrafa horního líce',
    description:
      'Půdorys: povrchová šrafa materiálu horní vrstvy desky bez místnosti (terasa, chodník) ve skutečných mm ' +
      '(navrh-povrchove-srafy). Pero a barvu dává materiál, typ čáry položka.',
    views: ['plan'],
    line: 'layer',
    defaults: ALWAYS,
    alsoIn: ['Šrafy'],
  },
  {
    key: 'slab.drainageLines',
    kind: 'slab',
    group: 'Desky',
    label: 'Hřbety a úžlabí spádu',
    description:
      'Půdorys: hranice rovinných ploch spádové vrstvy ploché střechy – hřbety (rozvodí) a úžlabí ' +
      '(navrh-plocha-strecha 4), čárkovaně jako tvar pod hydroizolací.',
    views: ['plan'],
    line: 'hidden',
    defaults: ALWAYS,
  },
  {
    key: 'slab.drainageArrows',
    kind: 'slab',
    group: 'Desky',
    label: 'Šipky spádu',
    description: 'Půdorys: v každé ploše ploché střechy šipka ve směru stékání s hodnotou spádu („2 %“).',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'slab.drains',
    kind: 'slab',
    group: 'Desky',
    label: 'Vpusti',
    description:
      'Půdorys: vpusti ploché střechy – kroužek s křížkem (nejméně velikost písma popisu) se značkou typu; ' +
      'pojistné přepady (chrlič přes atiku se šipkou ven).',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'slab.edgeStrip',
    kind: 'slab',
    group: 'Desky',
    label: 'Kačírkový pás',
    description:
      'Půdorys: pás u okraje zelené střechy (navrh-plocha-strecha P4) – šrafa materiálu pásu a jeho vnitřní ' +
      'hranice čarou.',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
