// Návrh BIM ikon k odsouhlasení (volba uživatele 2026-12-01 z galerie ikon, docs/navrh-ikon.md). Jen galerie
// (#ikony): ikony v programu (paths.ts) se přepnou až po souhlasu uživatele. Ke každé ikoně návrh N1 a dvě
// drobné obměny N2, N3. Šrafa se kreslí čarami (výjimka z „bez výplní“ jen v tom, že znázorňuje materiál).
import type { IconProposal } from './variants.ts';

export const ICON_DRAFTS: readonly IconProposal[] = [
  {
    icon: 'wall',
    title: 'Stěna',
    problem: '„obdélník s jednoduchou šikmou šrafou“',
    variants: [
      { key: 'N1', label: 'šrafa po 6', shapes: ['M3 8h18v8H3z', 'M4 16l8-8', 'M10 16l8-8', 'M16 16l5-5'] },
      { key: 'N2', label: 'řidší šrafa', shapes: ['M3 8h18v8H3z', 'M6 16l8-8', 'M13 16l8-8'] },
      {
        key: 'N3',
        label: 'tenčí stěna, hustší šrafa',
        shapes: ['M2 9h20v6H2z', 'M3 15l6-6', 'M8 15l6-6', 'M13 15l6-6', 'M18 15l4-4'],
      },
    ],
  },
  {
    icon: 'window',
    title: 'Okno',
    problem: '„pohled zepředu, obdélník na výšku dělený na 4 části“',
    variants: [
      { key: 'N1', label: 'rám dělený křížem', shapes: ['M6 3h12v18H6z', 'M12 3v18', 'M6 12h12'] },
      {
        key: 'N2',
        label: 's parapetem',
        shapes: ['M6 3h12v16H6z', 'M12 3v16', 'M6 11h12', 'M4 21h16'],
      },
      {
        key: 'N3',
        label: 'rám a zasklení',
        shapes: ['M6 3h12v18H6z', 'M8 5h8v14H8z', 'M12 5v14', 'M8 12h8'],
      },
    ],
  },
  {
    icon: 'opening',
    title: 'Otvor',
    problem: '„dva šrafované čtverečky (stěna), uprostřed nešrafovaný otvor v půdorysu“',
    variants: [
      {
        key: 'N1',
        label: 'kusy stěny se šrafou',
        shapes: ['M2 8h7v8H2z', 'M15 8h7v8h-7z', 'M2 12l4-4', 'M3 16l6-6', 'M15 12l4-4', 'M16 16l6-6'],
      },
      {
        key: 'N2',
        label: 'jedna čára šrafy',
        shapes: ['M2 8h7v8H2z', 'M15 8h7v8h-7z', 'M2 15l7-7', 'M15 15l7-7'],
      },
      {
        key: 'N3',
        label: 'tenčí stěna',
        shapes: ['M2 9h7v6H2z', 'M15 9h7v6h-7z', 'M2 13l4-4', 'M4 15l5-5', 'M15 13l4-4', 'M17 15l5-5'],
      },
    ],
  },
  {
    icon: 'roof',
    title: 'Střecha',
    problem: '„střecha z dvojité čáry, aby bylo poznat, že je zvýrazněná“',
    variants: [
      {
        key: 'N1',
        label: 'dům s dvojitou střechou',
        shapes: ['M2 12L12 4l10 8', 'M4 13.6L12 7.2l8 6.4', 'M5 12.8V20h14v-7.2', 'M10 20v-4h4v4'],
      },
      {
        key: 'N2',
        label: 'bez dveří',
        shapes: ['M2 12L12 4l10 8', 'M4 13.6L12 7.2l8 6.4', 'M5 12.8V20h14v-7.2'],
      },
      {
        key: 'N3',
        label: 'jen střecha na dvou zdech',
        shapes: ['M2 13L12 4l10 9', 'M4.5 14.6L12 7.9l7.5 6.7', 'M7 13.1V21', 'M17 13.1V21'],
      },
    ],
  },
  {
    icon: 'section',
    title: 'Řez',
    problem: '„dvě šipky jako teď a mezi nimi tečky – půdorysná značka řezu“',
    variants: [
      {
        key: 'N1',
        label: 'tečky',
        shapes: [
          'M12 3v3',
          'M12 18v3',
          'M12 9v.01',
          'M12 12v.01',
          'M12 15v.01',
          'M12 4h6',
          'M16 2l2 2-2 2',
          'M12 20h6',
          'M16 18l2 2-2 2',
        ],
      },
      {
        key: 'N2',
        label: 'čerchovaná (čárka–tečka)',
        shapes: [
          'M12 3v3',
          'M12 18v3',
          'M12 8.5v1.5',
          'M12 12v.01',
          'M12 14v1.5',
          'M12 4h6',
          'M16 2l2 2-2 2',
          'M12 20h6',
          'M16 18l2 2-2 2',
        ],
      },
      {
        key: 'N3',
        label: 'delší šipky, dvě tečky',
        shapes: [
          'M12 3v4',
          'M12 17v4',
          'M12 10v.01',
          'M12 14v.01',
          'M12 5h7',
          'M17 3l2 2-2 2',
          'M12 19h7',
          'M17 17l2 2-2 2',
        ],
      },
    ],
  },
  {
    icon: 'elevation',
    title: 'Pohled',
    problem: '„stejný domeček bez oken, z boku šipka, jako že se na něj někdo dívá“',
    variants: [
      {
        key: 'N1',
        label: 'domek a šipka zleva',
        shapes: ['M8 20h14', 'M10 20v-9l5-5 5 5v9', 'M2 14h5', 'M5 12l2 2-2 2'],
      },
      {
        key: 'N2',
        label: 'větší šipka',
        shapes: ['M8 20h14', 'M10 20v-9l5-5 5 5v9', 'M2 14h6', 'M5 11l3 3-3 3'],
      },
      {
        key: 'N3',
        label: 'bez čáry terénu',
        shapes: ['M10 20V11l5-5 5 5v9z', 'M2 14h5', 'M5 12l2 2-2 2'],
      },
    ],
  },
  {
    icon: 'level-dim',
    title: 'Výšková kóta',
    problem: '„bez čárky nahoře“',
    variants: [
      { key: 'N1', label: 'dnešní bez čárky', shapes: ['M4 14h16', 'M12 14l-4-4h8z'] },
      { key: 'N2', label: 'větší trojúhelník', shapes: ['M3 15h18', 'M12 15l-5-6h10z'] },
      { key: 'N3', label: 'větší, výš', shapes: ['M3 13h18', 'M12 13l-5-6h10z'] },
    ],
  },
  {
    icon: 'beam',
    title: 'Trám (krov)',
    problem: 'vybraná varianta C',
    variants: [
      { key: 'N1', label: 'C – vazba', shapes: ['M2 18L12 6l10 12', 'M2 18h20', 'M12 6v12'] },
      { key: 'N2', label: 'strmější', shapes: ['M3 19L12 4l9 15', 'M3 19h18', 'M12 4v15'] },
      { key: 'N3', label: 'krokve přesahují', shapes: ['M2 18L12 6l10 12', 'M5 14.4h14', 'M12 6v8.4'] },
    ],
  },
  {
    icon: 'dormer',
    title: 'Vikýř',
    problem: 'vybraná varianta A, „zvětšit vikýř“',
    variants: [
      { key: 'N1', label: 'A – větší vikýř', shapes: ['M2 21L22 7', 'M6 18.2V6', 'M6 6L18 9.8', 'M6 12h3'] },
      { key: 'N2', label: 's přesahem stříšky', shapes: ['M2 21L22 7', 'M6 18.2V6', 'M4 5.4L18 9.8'] },
      {
        key: 'N3',
        label: 'okno ve stěně vikýře',
        shapes: ['M2 21L22 7', 'M6 18.2V6', 'M6 6L18 9.8', 'M6 9h2.5', 'M6 14h2.5'],
      },
    ],
  },
  {
    icon: 'room',
    title: 'Místnost',
    problem: 'vybraná varianta C',
    variants: [
      { key: 'N1', label: 'C – tvar L s popisem', shapes: ['M3 3h11v7h7v11H3z', 'M7 13h6', 'M7 16h4'] },
      { key: 'N2', label: 'větší popis', shapes: ['M3 3h11v7h7v11H3z', 'M6 13h8', 'M6 16.5h5'] },
      { key: 'N3', label: 'L obráceně', shapes: ['M3 3h18v11h-7v7H3z', 'M6 9h7', 'M6 12.5h5'] },
    ],
  },
];
