// Předvolby výkresů C.1 až C.3 (navrh-situace 6.7, základy 26 a 31): data, ne kód – podklady shora dolů, jejich síla a
// místní úprava položek kresby. Předvolba se dá kdykoli změnit ručně jako každý styl.
import type { ItemValues } from '../style/items/types.ts';
import type { SiteImage } from '../terrain/types.ts';
import {
  ADDRESSES,
  BOUNDARIES,
  CADASTRE,
  CONTOURS,
  isDrawn,
  NUMBERS,
  PLOTS,
  STREETS,
  UTILITIES,
  ZONES,
  type Backdrop,
  type DrawnBackdrop,
  type SitePresetKey,
} from './types.ts';

/** Obrázky podle druhu: letecký snímek, topografická mapa, obrázek katastrální mapy, polohopis a všechny sítě. */
export type ImageSlot = 'photo' | 'map' | 'cadastreImage' | 'survey' | 'network';
type Look = Pick<Backdrop, 'visible' | 'strength'>;

export interface SitePreset {
  readonly key: SitePresetKey;
  /** Název v seznamu předvoleb: „C.2 Katastrální“. */
  readonly label: string;
  readonly look: Readonly<Record<DrawnBackdrop | ImageSlot, Look>>;
  /** Položky kresby jinak než ve stylu Situace. */
  readonly items: ItemValues;
  /** Přepínače na výkrese: popis a podklady, které zapíná dohromady. */
  readonly switches: readonly {
    readonly label: string;
    readonly of: readonly (DrawnBackdrop | ImageSlot)[];
  }[];
}

const on = (strength = 100): Look => ({ visible: true, strength });
const off = (strength = 100): Look => ({ visible: false, strength });
const hidden = { visible: false };

export const SITE_PRESETS: readonly SitePreset[] = [
  {
    key: 'c1',
    label: 'C.1 Širší',
    look: {
      [NUMBERS]: off(),
      [BOUNDARIES]: off(),
      [STREETS]: off(),
      [ADDRESSES]: off(),
      [CONTOURS]: off(),
      [CADASTRE]: off(),
      [PLOTS]: on(),
      photo: off(75),
      map: on(85),
      cadastreImage: off(),
      survey: off(),
      network: off(),
      [UTILITIES]: off(),
      [ZONES]: off(),
    },
    items: {
      'site.subject': { pen: 4 },
      'site.subjectFill': { options: { cover: 25 } },
      'site.affectedFill': hidden,
      'site.neighbourFill': hidden,
      'site.affected': hidden,
      'site.neighbour': hidden,
      'site.boundary': { pen: 1 },
      'site.houseFill': { color: '#b3261e' },
      'site.house': { pen: 2 },
      'site.houseNumber': hidden,
      'site.setback': hidden,
      'site.callout': { visible: true },
    },
    switches: [
      { label: 'Topografická mapa', of: ['map'] },
      { label: 'Letecký snímek', of: ['photo'] },
      { label: 'Hranice parcel', of: [BOUNDARIES] },
    ],
  },
  {
    key: 'c2',
    label: 'C.2 Katastrální',
    look: {
      [NUMBERS]: on(),
      [BOUNDARIES]: on(),
      [STREETS]: on(),
      [ADDRESSES]: off(),
      [CONTOURS]: off(),
      [CADASTRE]: on(),
      [PLOTS]: on(),
      photo: off(45),
      map: off(),
      cadastreImage: off(),
      survey: off(),
      network: off(),
      [UTILITIES]: off(),
      [ZONES]: off(),
    },
    items: {
      'site.affected': hidden,
      'site.neighbour': hidden,
      'site.building': hidden,
      'site.houseNumber': { options: { zero: false } },
      'site.setback': hidden,
    },
    switches: [
      { label: 'Katastrální mapa se značkami', of: [CADASTRE, BOUNDARIES, NUMBERS] },
      { label: 'Barvy pozemků', of: [PLOTS] },
      { label: 'Letecký snímek', of: ['photo'] },
    ],
  },
  {
    key: 'c3',
    label: 'C.3 Koordinační',
    look: {
      [NUMBERS]: on(),
      [BOUNDARIES]: on(),
      [STREETS]: on(),
      [ADDRESSES]: off(),
      [CONTOURS]: on(),
      [CADASTRE]: off(),
      [PLOTS]: off(),
      photo: off(50),
      map: off(),
      cadastreImage: off(),
      survey: on(50),
      network: on(70),
      [UTILITIES]: on(),
      [ZONES]: on(),
    },
    items: {
      'site.affected': hidden,
      'site.neighbour': hidden,
      'site.contour': { options: { step: '0.5' } },
    },
    switches: [
      { label: 'Parcely a čísla', of: [BOUNDARIES, NUMBERS] },
      { label: 'Polohopis', of: ['survey'] },
      { label: 'Inženýrské sítě', of: ['network'] },
      { label: 'Vrstevnice', of: [CONTOURS] },
      { label: 'Letecký snímek', of: ['photo'] },
    ],
  },
];

export const sitePreset = (key: SitePresetKey | undefined): SitePreset | undefined =>
  SITE_PRESETS.find((p) => p.key === key);

export const slotOf = (i: Pick<SiteImage, 'kind'> | undefined): ImageSlot =>
  i?.kind === 'cadastre' ? 'cadastreImage' : (i?.kind ?? 'photo');

const IMAGE_ORDER: readonly ImageSlot[] = ['network', 'survey', 'cadastreImage', 'photo', 'map'];
/** Pořadí obrázků shora: průhledné sítě a polohopis, katastr, letecký snímek a dole topografická mapa. */
export const imageRank = (i: Pick<SiteImage, 'kind'> | undefined): number => IMAGE_ORDER.indexOf(slotOf(i));

/** Co je vidět v pohledu bez předvolby hned, jakmile to v projektu je. */
const SHOWN: readonly string[] = [NUMBERS, BOUNDARIES, UTILITIES, ZONES];

/** Zapnutí a síla podkladu, který pohled ještě nezná. */
export function defaultLook(
  key: SitePresetKey | undefined,
  id: string,
  image: Pick<SiteImage, 'kind'> | undefined,
): Look {
  const look = sitePreset(key)?.look[isDrawn(id) ? id : slotOf(image)];
  // Obrázek se sám nezapne ani v předvolbě: o výměně podkladu rozhoduje příkaz, který ho přidal.
  if (look) return isDrawn(id) ? look : { ...look, visible: false };
  // Polohopis je jen podklad pod sítěmi a hranicemi (maketa SI1).
  return { visible: SHOWN.includes(id), strength: image?.kind === 'survey' ? 60 : 100 };
}
