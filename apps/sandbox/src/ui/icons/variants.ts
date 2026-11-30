// Návrhy variant nejhorších BIM ikon k výběru uživatelem (pravidla stylu ikon, koncepce rozhraní 6;
// seznam v docs/navrh-ikon.md). Jen galerie ikon (#ikony); do sady (paths.ts) se přenese vybraná varianta.
import type { IconName } from './paths.ts';

export interface IconVariant {
  readonly key: string;
  readonly label: string;
  readonly shapes: readonly string[];
}

export interface IconProposal {
  readonly icon: IconName;
  readonly title: string;
  /** Proč je dnešní ikona špatná. */
  readonly problem: string;
  readonly variants: readonly IconVariant[];
}

export const ICON_PROPOSALS: readonly IconProposal[] = [
  {
    icon: 'slab',
    title: 'Deska',
    problem: 'šikmý (axonometrický) pohled – jediná ikona ve 3D, v liště splývá s krychlí',
    variants: [
      { key: 'A', label: 'řez: deska na dvou stěnách', shapes: ['M2 9h20v5H2z', 'M5 14v6', 'M19 14v6'] },
      {
        key: 'B',
        label: 'půdorys: obrys se šrafou v rohu',
        shapes: ['M4 4h16v16H4z', 'M4 10l6-6', 'M4 16L16 4'],
      },
      {
        key: 'C',
        label: 'řez: deska se skladbou (podlaha)',
        shapes: ['M2 8h20v4H2z', 'M2 15h20', 'M2 12v3', 'M22 12v3'],
      },
    ],
  },
  {
    icon: 'beam',
    title: 'Trám (krov)',
    problem: 'stejný trojúhelník jako Vikýř a Střecha – v paletě se pletou',
    variants: [
      {
        key: 'A',
        label: 'průřez trámu s křížkem (ČSN)',
        shapes: ['M7 4h10v16H7z', 'M7 4l10 16', 'M17 4L7 20'],
      },
      {
        key: 'B',
        label: 'krokev v pohledu (šikmý pás)',
        shapes: ['M3 16L16 3', 'M8 21L21 8', 'M3 16l5 5', 'M16 3l5 5'],
      },
      {
        key: 'C',
        label: 'vazba: krokve, vazný trám, sloupek',
        shapes: ['M2 18L12 6l10 12', 'M2 18h20', 'M12 6v12'],
      },
    ],
  },
  {
    icon: 'dormer',
    title: 'Vikýř',
    problem: 'velký trojúhelník přebije vikýř; okno je malé a nečitelné',
    variants: [
      {
        key: 'A',
        label: 'řez: šikmá střecha a pultový vikýř',
        shapes: ['M2 20L22 6', 'M8 15.8V8', 'M8 8l8 2.2', 'M8 11h3'],
      },
      {
        key: 'B',
        label: 'pohled: střecha s vikýřem a oknem',
        shapes: ['M2 19h20', 'M2 19L7 6h10l5 13', 'M9 15v-5h6v5', 'M8.5 10h7', 'M12 12v3'],
      },
      {
        key: 'C',
        label: 'půdorys: hřeben a vikýř u okapu',
        shapes: ['M3 4h18v16H3z', 'M3 9h18', 'M8 20v-6h8v6', 'M12 18v-3'],
      },
    ],
  },
  {
    icon: 'room',
    title: 'Místnost',
    problem: 'čáry uvnitř nic neříkají – vypadá jako půdorys (plan)',
    variants: [
      {
        key: 'A',
        label: 'obrys s křížem (vztažný bod)',
        shapes: ['M3 3h18v18H3z', 'M3 3l18 18', 'M21 3L3 21'],
      },
      { key: 'B', label: 'obrys s popisem (číslo, plocha)', shapes: ['M3 3h18v18H3z', 'M8 10h8', 'M8 14h5'] },
      { key: 'C', label: 'tvar L s popisem', shapes: ['M3 3h11v7h7v11H3z', 'M7 13h6', 'M7 16h4'] },
    ],
  },
];
