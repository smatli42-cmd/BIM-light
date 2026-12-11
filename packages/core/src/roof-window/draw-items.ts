// Položky kresby střešního okna v půdorysu (návrh střešních oken 3.3, Rozhodl Code 6): průmět rámu čarou
// nad rovinou řezu (tlustá čerchovaná se dvěma tečkami), úhlopříčky tenkou čarou téhož typu, popis;
// v řezu a pohledu lemování (návrh 3.3: Projekt ano).
import { ALWAYS, sameIn, type DrawItem } from '../style/items/types.ts';

export const ROOF_WINDOW_ITEMS = [
  {
    key: 'roofWindow.plan',
    kind: 'slabOpening',
    group: 'Okna a dveře',
    label: 'Střešní okno v půdorysu',
    description:
      'Půdorys podkroví: průmět rámu střešního okna čarou nad rovinou řezu (čerchovaná se dvěma tečkami).',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'roofWindow.diagonals',
    kind: 'slabOpening',
    group: 'Okna a dveře',
    label: 'Úhlopříčky střešního okna',
    description: 'Půdorys: úhlopříčky v průmětu rámu střešního okna tenkou čarou nad rovinou řezu.',
    views: ['plan'],
    line: 'above',
    defaults: sameIn({ visible: true, pen: 1 }),
  },
  {
    key: 'roofWindow.label',
    kind: 'slabOpening',
    group: 'Okna a dveře',
    label: 'Popis střešního okna',
    description: 'Půdorys: označení (O05), rozměr rámu (78/118) a výška spodní hrany nad podlažím (SH 1000).',
    views: ['plan'],
    defaults: ALWAYS,
  },
  {
    key: 'roofWindow.flashing',
    kind: 'slabOpening',
    group: 'Okna a dveře',
    label: 'Lemování střešního okna',
    description:
      'Řez a pohled: lemování (oplechování) kolem rámu nad krytinou. Studie ne, Projekt ano; ve 3D vždy.',
    views: ['section', 'elevation'],
    defaults: { coarse: { visible: false }, medium: { visible: true }, fine: { visible: true } },
  },
] as const satisfies readonly DrawItem[];
