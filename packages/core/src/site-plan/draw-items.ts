// Položky kresby situace (navrh-situace 6.5 až 6.7, základy 11, 32): barvy, pera a velikosti čísel jsou data, vše jde
// změnit stylem i pohledem.
import { NETWORK_ITEMS } from './networks/draw-items.ts';
import type { ItemDetail, ItemOption, ItemValue } from '../style/items/types.ts';

const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });
const PLAN = { kind: 'site', group: 'Situace', views: ['plan'], line: 'projection' } as const;
const on = (pen: number, color: string, more: ItemValue = {}) =>
  ALL({ visible: true, pen, color, lineType: 'solid', ...more });
const SIZE: ItemOption = {
  label: 'Velikost',
  description: 'výška čísla v mm na papíře, ve všech měřítkách stejná',
  type: 'number',
  min: 1,
  max: 10,
};
const COVER: ItemOption = {
  label: 'Krytí',
  description: 'kolik procent plochy pod výplní zakryje (100 = neprůhledná)',
  type: 'number',
  min: 0,
  max: 100,
};
const STEP: ItemOption = {
  label: 'Po',
  description: 'výškový rozdíl sousedních vrstevnic',
  enum: ['0.25', '0.5', '1', '2', '5'],
  names: { '0.25': '0,25 m', '0.5': '0,5 m', '1': '1 m', '2': '2 m', '5': '5 m' },
};
const ZERO: ItemOption = {
  label: 'S výškou ±0,000',
  description: 'pod číslem stavby napsat nadmořskou výšku ±0,000',
  type: 'boolean',
};

const PLOT_ITEMS = [
  {
    ...PLAN,
    key: 'site.subjectFill',
    label: 'Situace – plocha řešeného pozemku',
    description: 'Barva plochy řešeného pozemku v podkladu Barvy pozemků.',
    options: { cover: COVER },
    defaults: on(1, '#c62828', { options: { cover: 6 } }),
  },
  {
    ...PLAN,
    key: 'site.affectedFill',
    label: 'Situace – plocha dotčeného pozemku',
    description: 'Barva plochy dotčených pozemků v podkladu Barvy pozemků.',
    options: { cover: COVER },
    defaults: on(1, '#e67814', { options: { cover: 18 } }),
  },
  {
    ...PLAN,
    key: 'site.neighbourFill',
    label: 'Situace – plocha sousedního pozemku',
    description: 'Barva plochy sousedních pozemků v podkladu Barvy pozemků.',
    options: { cover: COVER },
    defaults: on(1, '#2463eb', { options: { cover: 9 } }),
  },
] as const;

const MAP_ITEMS = [
  {
    ...PLAN,
    key: 'site.cadastreLine',
    label: 'Situace – vnitřní kresba katastru',
    description: 'Obrysy budov a předměty katastrální mapy uvnitř parcel (pero 0,13).',
    defaults: on(1, '#1b2130'),
  },
  {
    ...PLAN,
    key: 'site.building',
    label: 'Situace – budovy podle katastru',
    description: 'Plocha okolních budov.',
    options: { cover: COVER },
    defaults: on(1, '#969ea8', { options: { cover: 34 } }),
  },
  {
    ...PLAN,
    key: 'site.mark',
    label: 'Situace – značky katastru',
    description: 'Značky druhů pozemků a budov, velikost na papíře podle předpisu.',
    defaults: on(1, '#1b2130'),
  },
  {
    ...PLAN,
    key: 'site.contour',
    label: 'Situace – vrstevnice',
    description: 'Vrstevnice rostlého terénu (hnědě, pero 0,13) a jejich výškový rozdíl.',
    options: { step: STEP },
    defaults: on(1, '#8a5a2b', { options: { step: '1' } }),
  },
  {
    ...PLAN,
    key: 'site.contourMajor',
    label: 'Situace – hlavní vrstevnice',
    description: 'Každá pátá vrstevnice s výškou v m n. m. (pero 0,35).',
    options: { size: SIZE },
    defaults: on(4, '#8a5a2b', { options: { size: 1.8 } }),
  },
  {
    ...PLAN,
    key: 'site.street',
    label: 'Situace – názvy ulic',
    description: 'Název ulice podél její osy, velikost v milimetrech na papíře.',
    options: { size: SIZE },
    defaults: on(1, '#4b5563', { options: { size: 2.5 } }),
  },
  {
    ...PLAN,
    key: 'site.address',
    label: 'Situace – adresy',
    description: 'Čísla popisná a orientační, velikost v milimetrech na papíře.',
    options: { size: SIZE },
    defaults: on(1, '#4b5563', { options: { size: 1.5 } }),
  },
] as const;

export const SITE_ITEMS = [
  {
    ...PLAN,
    key: 'site.boundary',
    label: 'Situace – hranice parcel',
    description: 'Hranice parcel z katastru (pero 0,18).',
    defaults: on(2, '#1b2130'),
  },
  {
    ...PLAN,
    key: 'site.subject',
    label: 'Situace – řešený pozemek',
    description: 'Hranice pozemku, na kterém stavba stojí (červeně, pero 0,50).',
    defaults: on(5, '#c62828'),
  },
  {
    ...PLAN,
    key: 'site.affected',
    label: 'Situace – dotčený pozemek',
    description: 'Hranice pozemku dotčeného přípojkou, sjezdem nebo záborem (oranžově, pero 0,35).',
    defaults: on(4, '#c25e00'),
  },
  {
    ...PLAN,
    key: 'site.neighbour',
    label: 'Situace – sousední pozemek',
    description: 'Hranice pozemku se společnou hranicí s řešeným (modře, pero 0,35).',
    defaults: on(4, '#2463eb'),
  },
  {
    ...PLAN,
    key: 'site.casing',
    label: 'Situace – lem čar na snímku',
    description: 'Světlý lem pod hranicemi parcel, když je pod nimi letecký snímek (bílý, pero 0,70).',
    defaults: on(6, '#ffffff'),
  },
  {
    ...PLAN,
    key: 'site.number',
    label: 'Situace – čísla parcel',
    description: 'Čísla parcel, velikost v milimetrech na papíře.',
    options: { size: SIZE },
    defaults: on(2, '#1b2130', { options: { size: 2 } }),
  },
  {
    ...PLAN,
    key: 'site.subjectNumber',
    label: 'Situace – číslo řešeného pozemku',
    description: 'Číslo řešeného pozemku tučně a červeně, velikost v milimetrech na papíře.',
    options: { size: SIZE },
    defaults: on(2, '#c62828', { options: { size: 2.5 } }),
  },
  {
    ...PLAN,
    key: 'site.numberPad',
    label: 'Situace – podklad čísla na snímku',
    description: 'Světlý podklad pod číslem parcely, když je pod ním letecký snímek.',
    defaults: on(1, '#ffffff'),
  },
  {
    ...PLAN,
    key: 'site.leader',
    label: 'Situace – odkazová čára čísla',
    description: 'Tenká čára od posunutého čísla k jeho parcele, když číslo leží mimo ni.',
    defaults: on(1, '#1b2130'),
  },
  {
    ...PLAN,
    key: 'site.house',
    label: 'Situace – obrys stavby',
    description: 'Obrys stavby (červeně, pero 0,50).',
    defaults: on(5, '#b3261e'),
  },
  {
    ...PLAN,
    key: 'site.houseNumber',
    label: 'Situace – číslo stavby',
    description: 'Číslo stavebního objektu a pod ním výška ±0,000, velikost v milimetrech na papíře.',
    options: { size: SIZE, zero: ZERO },
    defaults: on(1, '#1b2130', { options: { size: 2.5, zero: true } }),
  },
  {
    ...PLAN,
    key: 'site.setback',
    label: 'Situace – odstupy od hranic',
    description: 'Kóty nejkratší vzdálenosti stavby od stran řešeného pozemku v metrech (pero 0,13).',
    options: { size: SIZE },
    defaults: on(1, '#1b2130', { options: { size: 2 } }),
  },
  {
    ...PLAN,
    key: 'site.callout',
    label: 'Situace – popis řešeného pozemku',
    description: 'Popis „řešený pozemek“ s odkazovou čarou, když je pozemek ve výkresu malý.',
    options: { size: SIZE },
    defaults: ALL({ visible: false, pen: 2, color: '#c62828', lineType: 'solid', options: { size: 3 } }),
  },
  {
    ...PLAN,
    key: 'site.houseFill',
    label: 'Situace – výplň stavby',
    description: 'Plocha stavby v situaci.',
    defaults: on(1, '#f2b8a6'),
  },
  {
    ...PLAN,
    key: 'site.north',
    label: 'Situace – severka',
    description: 'Severka v pravém horním rohu výřezu.',
    defaults: on(1, '#1b2130'),
  },
  ...PLOT_ITEMS,
  ...MAP_ITEMS,
  ...NETWORK_ITEMS,
] as const;
