// Položky kresby základů (návrh 3.10, základy 11, 32): význam čáry a pero, vše jde změnit stylem i pohledem.
import type { ItemDetail, ItemValue } from '../style/items/types.ts';

const GROUP = 'Základy';
const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });
/** Barva zemnicího pásku na výkresech základů. */
const EARTH = '#8a5a00';
const PLAN = { kind: 'footing', group: GROUP, views: ['plan'] } as const;

export const FOOTING_ITEMS = [
  {
    ...PLAN,
    key: 'footing.outline',
    label: 'Základ – obrys v základové spáře',
    description:
      'Půdorys základů: obrys pasů a patek v základové spáře, spojené pasy bez dělicí čáry (pero 0,70).',
    line: 'cut',
    defaults: ALL({ visible: true, pen: 6 }),
  },
  {
    ...PLAN,
    key: 'footing.top',
    label: 'Základ – horní hrany a bednění',
    description: 'Půdorys základů: hrany ztraceného bednění a horního stupně pasu (pero 0,35).',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 4 }),
  },
  {
    ...PLAN,
    key: 'footing.hidden',
    label: 'Základ – skryté hrany',
    description: 'Půdorys základů: hrany hlubšího pasu zakryté mělčím (čárkovaně, pero 0,35).',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 4 }),
  },
  {
    ...PLAN,
    key: 'footing.step',
    label: 'Základ – odskok základové spáry',
    description:
      'Půdorys základů: čára přes pas v místě, kde se mění úroveň základové spáry (čárkovaně, pero 0,70).',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 6 }),
  },
  {
    ...PLAN,
    key: 'footing.opening',
    label: 'Základ – prostup pasem',
    description: 'Půdorys základů: boky prostupu přes pas (čárkovaně, pero 0,35).',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 4 }),
  },
  {
    ...PLAN,
    key: 'footing.openingCross',
    label: 'Základ – úhlopříčky prostupu',
    description: 'Půdorys základů: tenké úhlopříčky v prostupu (čárkovaně, pero 0,18).',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    ...PLAN,
    key: 'footing.level',
    label: 'Základ – výška základové spáry',
    description:
      'Půdorys základů: rámeček s výškou spáry u úseků pasu s odskoky a u pasů, které se stýkají v různých výškách.',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    ...PLAN,
    key: 'footing.openingLabel',
    label: 'Základ – popisek prostupu',
    description: 'Půdorys základů: označení, rozměr a dno prostupu na odkazové čáře (pero 0,18).',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    ...PLAN,
    key: 'footing.axis',
    label: 'Základ – osy pasů',
    description: 'Půdorys základů: osa pasu mezi konci (čerchovaně, pero 0,18).',
    line: 'axis',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    ...PLAN,
    key: 'footing.post',
    label: 'Základ – sloupek nad patkou',
    description: 'Půdorys základů: boky sloupku nad patkou, čerchovaně s přetažením přes roh (pero 0,18).',
    line: 'axis',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    ...PLAN,
    key: 'footing.earth',
    label: 'Základ – zemnicí pásek',
    description:
      'Půdorys základů: zemnicí pásek v ose pasů (čárkovaně, pero 0,35, okrová). Vypnuté = nekreslí se.',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 4, color: EARTH }),
  },
  {
    ...PLAN,
    key: 'footing.earthOutlet',
    label: 'Základ – vývod zemnicího pásku',
    description:
      'Půdorys základů: kroužek v místě vývodu zemnicího pásku ze základu (plně, pero 0,35, okrová).',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 4, color: EARTH }),
  },
  {
    ...PLAN,
    key: 'footing.folded',
    label: 'Základ – sklopený řez',
    description:
      'Půdorys základů: obrys příčného řezu pasem sklopeného do výkresu, se šrafou materiálů (pero 0,25).',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 3 }),
  },
  {
    kind: 'footing',
    group: GROUP,
    views: ['section'],
    key: 'footing.earthCut',
    label: 'Základ – zemnicí pásek v řezu',
    description: 'Řez: průřez zemnicího pásku v pasu nad základovou spárou (plný, okrová).',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 2, color: EARTH }),
  },
  {
    kind: 'footing',
    group: GROUP,
    views: ['section'],
    key: 'footing.view',
    label: 'Základ – za rovinou řezu',
    description: 'Řez: hrany základů za rovinou řezu. Ve skutečnosti jsou v zemi, proto výchozí skryté.',
    line: 'projection',
    defaults: ALL({ visible: false }),
  },
] as const;
