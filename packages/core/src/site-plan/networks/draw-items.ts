// Položky kresby sítí a přípojek (navrh-situace 4.3 a kap. 9 bod 10): barva každého druhu je ve stylu. Síť z technické
// mapy je obrázek; jiná barva než výchozí ho přebarví.
import type { ItemDetail, ItemOption, ItemValue } from '../../style/items/types.ts';
import type { NetworkLayer } from '../../terrain/types.ts';

const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });
const PLAN = { kind: 'site', group: 'Situace', views: ['plan'], line: 'projection' } as const;
const COVER: ItemOption = {
  label: 'Krytí pásma',
  description: 'kolik procent plochy pod ochranným pásmem zakryje (100 = neprůhledná)',
  type: 'number',
  min: 0,
  max: 100,
};

/** Barvy, ve kterých sítě kreslí sama technická mapa. */
export const NETWORK_COLOR: Readonly<Record<NetworkLayer, string>> = {
  power: '#e0131a',
  telecom: '#c400d4',
  water: '#1463d6',
  sewer: '#8a5a10',
  gas: '#4fd31c',
  heat: '#e07b00',
};

const network = <K extends string>(key: K, label: string, layer: NetworkLayer) => ({
  ...PLAN,
  key,
  label: `Situace – síť: ${label}`,
  description: 'Barva sítě z technické mapy v kresbě i v legendě; výchozí je barva mapy.',
  defaults: ALL({ visible: true, pen: 2, color: NETWORK_COLOR[layer], lineType: 'solid' }),
});
const connection = <K extends string>(key: K, label: string, color: string) => ({
  ...PLAN,
  key,
  label: `Situace – přípojka: ${label}`,
  description: 'Vedení nakreslené v programu (pero 0,50) a plocha jeho ochranného pásma.',
  options: { cover: COVER },
  defaults: ALL({ visible: true, pen: 5, color, lineType: 'dash-dot', options: { cover: 16 } }),
});

export const NETWORK_ITEMS = [
  network('site.netPower', 'elektřina', 'power'),
  network('site.netTelecom', 'sdělovací a rádiové spoje', 'telecom'),
  network('site.netWater', 'vodovod', 'water'),
  network('site.netSewer', 'kanalizace', 'sewer'),
  network('site.netGas', 'plyn', 'gas'),
  network('site.netHeat', 'teplo', 'heat'),
  connection('site.linePower', 'elektřina', '#d4161c'),
  connection('site.lineTelecom', 'sdělovací', '#a300b0'),
  connection('site.lineWater', 'vodovod', '#1463d6'),
  connection('site.lineSewer', 'kanalizace', '#8a5a10'),
  connection('site.lineGas', 'plyn', '#2e9e0c'),
  connection('site.lineHeat', 'teplo', '#c05a00'),
  {
    ...PLAN,
    key: 'site.lineCasing',
    label: 'Situace – lem přípojek',
    description: 'Světlý lem pod přípojkou, ať je vidět přes sítě (bílý, pero 1,00).',
    defaults: ALL({ visible: true, pen: 7, color: '#ffffff', lineType: 'solid' }),
  },
] as const;

export const NETWORK_ITEM = {
  power: 'site.netPower',
  telecom: 'site.netTelecom',
  water: 'site.netWater',
  sewer: 'site.netSewer',
  gas: 'site.netGas',
  heat: 'site.netHeat',
} as const satisfies Record<NetworkLayer, string>;
