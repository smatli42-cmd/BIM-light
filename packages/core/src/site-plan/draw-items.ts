// Položky kresby situace (navrh-situace 6.5 až 6.7, základy 11, 32): barvy, pera a velikosti čísel jsou data, vše jde
// změnit stylem i pohledem.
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
    description: 'Obrys stavby a popis s výškou ±0,000 (červeně, pero 0,50).',
    defaults: on(5, '#b3261e'),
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
] as const;
