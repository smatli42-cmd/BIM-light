// Položky kresby zařízení v podhledu (podhledy P7; základy 11, 32).
import { sameIn } from '../style/items/types.ts';

const base = { kind: 'ceiling', group: 'Podhledy' } as const;

export const CEILING_FIXTURE_ITEMS = [
  {
    ...base,
    views: ['plan'],
    key: 'ceiling.fixture',
    label: 'Podhled – zařízení v pohledu na strop',
    description:
      'Pohled na strop: bodovky, svítidla, výustky, dvířka a hlásiče skutečným obrysem se značkou. Malé kulaté se ' +
      'nakreslí aspoň v zadané velikosti.',
    line: 'projection',
    defaults: sameIn({ visible: true, pen: 2, options: { size: 3 } }),
    options: {
      size: {
        label: 'Nejmenší velikost (mm)',
        description: 'Nejmenší průměr kulatého zařízení (mm na papíře).',
        type: 'number',
        min: 0,
        max: 20,
      },
    },
  },
  {
    ...base,
    views: ['plan'],
    key: 'ceiling.fixtureAbove',
    label: 'Podhled – zařízení v půdorysu',
    description:
      'Půdorys: obrys zařízení v podhledu nad rovinou řezu, čárkovaně. Kde je vidět elektro značka svítidla, obrys se nekreslí.',
    line: 'hidden',
    defaults: sameIn({ visible: true, pen: 1 }),
  },
  {
    ...base,
    views: ['section'],
    key: 'ceiling.fixtureCut',
    label: 'Podhled – zařízení v řezu',
    description: 'Řez: svítidla, výustky, dvířka a hlásiče v podhledu proříznuté rovinou i za ní.',
    line: 'projection',
    defaults: sameIn({ visible: true, pen: 3 }),
  },
] as const;
