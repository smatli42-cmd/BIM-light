// Položky kresby základů (návrh 3.10, základy 11, 32): význam čáry a pero, vše jde změnit stylem i pohledem.
import type { ItemDetail, ItemValue } from '../style/items/types.ts';

const GROUP = 'Základy';
const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });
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
