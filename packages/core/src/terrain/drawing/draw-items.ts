// Položky kresby terénu v půdorysu, řezu a pohledu (navrh-teren T1b a kap. 8, základy 11, 32): pera, barvy, rozteč a
// popisy jsou data, vše jde změnit stylem i pohledem. Situace má vlastní vrstevnice (site-plan/draw-items.ts).
import type { ItemDetail, ItemOption, ItemValue } from '../../style/items/types.ts';
import { TERRAIN_COLORS } from '../colors.ts';

const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });
const COMMON = { kind: 'site', group: 'Terén' } as const;
const PLAN = { ...COMMON, views: ['plan'], line: 'projection' } as const;
const on = (pen: number, color: string, more: ItemValue = {}) =>
  ALL({ visible: true, pen, color, lineType: 'solid', ...more });

const STEP: ItemOption = {
  label: 'Po',
  description:
    'výškový rozdíl sousedních vrstevnic; auto = 0,5 m do měřítka 1 : 200, v menším měřítku (1 : 500) 1 m',
  enum: ['auto', '0.25', '0.5', '1', '2', '5'],
  names: { auto: 'podle měřítka', '0.25': '0,25 m', '0.5': '0,5 m', '1': '1 m', '2': '2 m', '5': '5 m' },
};
const STOREYS: ItemOption = {
  label: 'Podlaží',
  description: 'ground = jen půdorys podlaží nejblíž ±0,000 (kolem něj terén je), all = všechny půdorysy',
  enum: ['ground', 'all'],
  names: { ground: 'jen u země', all: 'všechna' },
};
const AROUND: ItemOption = {
  label: 'Okolí domu',
  description: 'jak daleko od stavby se terén v půdorysu kreslí (m); 0 = celý terén',
  type: 'number',
  min: 0,
  max: 500,
};
const EVERY: ItemOption = {
  label: 'Silná',
  description: 'kolikátá vrstevnice je hlavní; 0 = žádná',
  enum: ['0', '2', '4', '5', '10'],
  names: { 0: 'žádná', 2: 'každá 2.', 4: 'každá 4.', 5: 'každá pátá', 10: 'každá 10.' },
};
const LABELS: ItemOption = {
  label: 'Popisy',
  description: 'nadmořská výška v přerušení hlavní vrstevnice',
  type: 'boolean',
};
const SIZE: ItemOption = {
  label: 'Velikost',
  description: 'výška písma popisu v mm na papíře, ve všech měřítkách stejná',
  type: 'number',
  min: 1,
  max: 10,
};
const DEPTH: ItemOption = {
  label: 'Pruh',
  description: 'výška šrafovaného pruhu zeminy pod čarou terénu v mm na papíře',
  type: 'number',
  min: 1,
  max: 50,
};

export const TERRAIN_ITEMS = [
  {
    ...PLAN,
    key: 'terrain.contour',
    label: 'Terén – vrstevnice',
    description:
      'Vrstevnice rostlého terénu v půdorysu (hnědě, pero 0,13), jejich rozteč a rozsah kolem domu.',
    options: { step: STEP, storeys: STOREYS, around: AROUND },
    defaults: on(1, TERRAIN_COLORS.contour, { options: { step: 'auto', storeys: 'ground', around: 25 } }),
  },
  {
    ...PLAN,
    key: 'terrain.contourMajor',
    label: 'Terén – hlavní vrstevnice',
    description: 'Každá pátá vrstevnice (pero 0,35) s výškou v m n. m. v přerušení čáry.',
    options: { every: EVERY, labels: LABELS, size: SIZE },
    defaults: on(4, TERRAIN_COLORS.contour, { options: { every: '5', labels: true, size: 1.8 } }),
  },
  {
    ...PLAN,
    key: 'terrain.plot',
    label: 'Terén – hranice pozemku',
    description: 'Hranice řešeného pozemku v půdorysu (červeně čerchovaně, pero 0,35).',
    defaults: on(4, TERRAIN_COLORS.parcel, { lineType: 'dash-dot' }),
  },
  {
    ...COMMON,
    views: ['section', 'elevation'],
    line: 'cut',
    key: 'terrain.line',
    label: 'Terén – čára terénu',
    description:
      'Řez: průnik terénu s rovinou řezu mimo dům. Pohled: terén u paty fasády (pero 0,50; pod čarou se z fasády nic nekreslí).',
    defaults: ALL({ visible: true, pen: 5, lineType: 'solid' }),
  },
  {
    ...COMMON,
    views: ['section'],
    line: 'hidden',
    key: 'terrain.throughHouse',
    label: 'Terén – původní terén přes dům',
    description: 'Řez: čára rostlého terénu uvnitř domu (čárkovaně, pero 0,25).',
    defaults: ALL({ visible: true, pen: 3, lineType: 'dashed' }),
  },
  {
    ...COMMON,
    views: ['section'],
    line: 'layer',
    key: 'terrain.soil',
    label: 'Terén – zemina',
    description: 'Řez: pruh šrafy zeminy pod čarou terénu, uvnitř domu není (pero 0,13).',
    options: { depth: DEPTH },
    defaults: on(1, TERRAIN_COLORS.soilHatch, { options: { depth: 5 } }),
  },
  {
    ...COMMON,
    views: ['elevation'],
    line: 'hidden',
    key: 'terrain.below',
    label: 'Terén – stavba pod terénem',
    description: 'Pohled: obrys stěn a základů pod čarou terénu (čárkovaně, pero 0,18).',
    defaults: ALL({ visible: true, pen: 2, lineType: 'dashed' }),
  },
] as const;
