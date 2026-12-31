// Sada ikon BIM-light (koncepce rozhraní, část 6 – pravidla stylu): mřížka 24 × 24, okraj 2, čára 1,5,
// kulaté konce a spoje, bez výplní, barva z motivu (currentColor). Ikona = seznam tvarů SVG: path „d“,
// kruh „c:cx,cy,r“, obdélník „r:x,y,šířka,výška,zaoblení“. Obecné akce jsou z Lucide (paths-lucide.ts),
// BIM ikony níže jsou nakreslené pro tento projekt; zařazení a použití je v katalogu (catalog.ts).
import { CABINET_ICONS } from './paths-cabinet.ts';
import { CAD_ICONS } from './paths-cad.ts';
import { CONTENTS_ICONS } from './paths-contents.ts';
import { OSNAP_ICONS } from './paths-osnap.ts';
import { TEMPLATE_ICONS } from './paths-template.ts';
import { TERRAIN_ICONS } from './paths-terrain.ts';
import { LUCIDE_ICONS } from './paths-lucide.ts';

const SCAN = [
  'M3 7V5a2 2 0 0 1 2-2h2',
  'M17 3h2a2 2 0 0 1 2 2v2',
  'M21 17v2a2 2 0 0 1-2 2h-2',
  'M7 21H5a2 2 0 0 1-2-2v-2',
] as const;

const OWN_ICONS = {
  // Výběr a nástroje (paleta C)
  'select-box': ['M4 8V4h4', 'M16 4h4v4', 'M20 16v4h-4', 'M8 20H4v-4', 'M10 4h4', 'M10 20h4'],
  // Ikony prvků podle volby uživatele 2026-12-01 (galerie ikon, docs/navrh-ikon.md): stěna = pás se šikmou šrafou.
  wall: ['M2 9h20v6H2z', 'M3 15l6-6', 'M8 15l6-6', 'M13 15l6-6', 'M18 15l4-4'],
  'wall-arc': ['M4 19A12 12 0 0 1 20 9', 'M7 20.5A9 9 0 0 1 20.5 12.5', 'M4 19l3 1.5', 'M20 9l.5 3.5'],
  'wall-line': ['M3 18L21 6', 'M5 10h10v4H5z'],
  rect: ['M4 5h16v14H4z', 'M7 8h10v8H7z'],
  // Deska: šikmo viděná deska (tloušťka) a metody (mnohoúhelník, obdélník, natočený, podle stěn)
  slab: ['M3 10l7-4h11l-7 4z', 'M3 10v4h11l7-4v-4', 'M14 10v4'],
  // Podhled (schválená maketa podhledů): strop, závěsy a snížená plocha.
  ceiling: ['M3 4.5h18', 'M7.5 4.5v7.5', 'M16.5 4.5v7.5', 'M3 12h6v4.5h6V12h6'],
  // Základy (schválená maketa základů, N1): pas s nadezdívkou, víc stěn najednou, poloha osy pasu.
  footing: ['M9 3v9H4v7h16v-7h-5V3', 'M9 12h6'],
  'footing-pad': ['M4 14l8-4 8 4-8 4z', 'M4 14v3l8 4 8-4v-3', 'M10.5 12.5V4h3v8.5'],
  // Odskok a prostup podle schválené makety základů (N5, N1).
  'footing-step': ['M3 7h7v5h6v5h5', 'M3 12h2', 'M5 14v3', 'M8 17h3', 'M11 19v2', 'M14 21h3', 'M19 21h2'],
  'footing-opening': ['M4 7h16v10H4z', 'M9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0'],
  'footing-line': [
    'M4 8L20 5',
    'M4 14l16-3',
    'M2.8 11a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0',
    'M18.8 8a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0',
  ],
  'footing-walls': ['M3 5h18', 'M6 5v7H3.5v5h7v-5H8V5', 'M16 5v7h-2.5v5h7v-5H18V5'],
  'footing-axis-out': ['M6 4v16', 'M18 4v16', 'M9 3v3', 'M9 8v3', 'M9 13v3', 'M9 18v3'],
  'footing-axis-mid': ['M8 4v16', 'M16 4v16', 'M12 3v3', 'M12 8v3', 'M12 13v3', 'M12 18v3'],
  'footing-axis-in': ['M6 4v16', 'M18 4v16', 'M15 3v3', 'M15 8v3', 'M15 13v3', 'M15 18v3'],
  // Místnost: obrys tvaru L s popisem (číslo, plocha).
  room: ['M3 3h11v7h7v11H3z', 'M6 13h8', 'M6 16.5h5'],
  // Střecha: dům se zvýrazněnou (dvojitou) čarou střechy; tvary (valbová, sedlová, pultová) v půdorysu
  roof: ['M2 12L12 4l10 8', 'M4 13.6L12 7.2l8 6.4', 'M5 12.8V20h14v-7.2', 'M10 20v-4h4v4'],
  // Vikýř v řezu: hlavní střecha, čelo vikýře a pultová stříška s přesahem, spád dolů od hlavní střechy k čelu.
  dormer: ['M2 22L20 4', 'M6 18V8', 'M4 8.4L18.5 5.5'],
  // Střešní okno: rovina střechy v řezu, rám okna v ní a vodorovné / svislé ostění pod ním.
  // Vpusť ploché střechy: kroužek s křížkem (značka výkresu střechy).
  drain: ['M12 4a8 8 0 1 0 0.01 0', 'M6.3 6.3l11.4 11.4', 'M17.7 6.3L6.3 17.7'],
  'roof-window': ['M2 21L21 4', 'M8.5 15.2L14.5 9.8', 'M8.5 15.2V20', 'M14.5 9.8H21'],
  // Schodiště: stupně v řezu (vlastní kresba ve stylu palety).
  stair: ['M3 21h4v-4h4v-4h4V9h4V5h2', 'M3 21L21 5'],
  // Zábradlí: madlo nahoře, sloupky a svislé pruty výplně (vlastní kresba ve stylu palety).
  railing: ['M2 6h20', 'M3 6v15', 'M21 6v15', 'M2 21h20', 'M7.5 9v12', 'M12 9v12', 'M16.5 9v12'],
  // Sestava nábytku (A5d, schválená maketa): kusy vedle sebe a sokl; přidat kus, společný díl, zpět.
  assembly: ['M3 5h8v9H3zM13 5h8v9h-8zM3 16h18v4H3z'],
  addPiece: ['M4 7h11v13H4zM9.5 7v13M19 2v6M16 5h6'],
  sharedPart: ['M4 4h7v10H4zM13 4h7v10h-7zM3 17h18v3H3z'],
  back: ['M10 6l-6 6 6 6M4 12h16'],
  pieces: ['M3 5h8v14H3zM13 5h8v14h-8z'],
  sharedG: ['M3 6h18v4H3zM3 14h18v4H3z'],
  // Skříň (nábytek N1): dvoukřídlá skříň na soklu, úchytky u středu.
  cabinet: ['M4 3h16v16H4z', 'M12 3v16', 'M5 19v2', 'M19 19v2', 'M10 10v2', 'M14 10v2'],
  // Předmět (volný nábytek P1): židle z boku – opěradlo, sedák, nohy.
  item: ['M7 3v18', 'M7 12h11v9', 'M7 15h11'],
  // Zařizovací předmět (maketa navrh-zarizovaci-predmety): umyvadlo z boku s baterií.
  fixture: ['M4 10h16c0 5-3 8-8 8s-8-3-8-8z', 'M12 10V4h4'],
  'symbol-2d': ['c:12,9,6', 'M12 7.5V21', 'M12 13.5l3-3', 'M12 11.5l-2.5-2.5', 'M8 21h8'],
  // Elektro (E2a, zatím): značka zásuvky na líci stěny – půlkruh, líc a přívod; podobu dodá Fable.
  electro: ['M3 20h18', 'M6 20a6 6 0 0 1 12 0', 'M12 14V4', 'M9 4h6'],
  // Spojit prvky: dva trámy dotažené do rohu s pokosem (vlastní kresba).
  'hide-line': [
    'M3 18h5',
    'M16 18h5',
    'M11 18h.01',
    'M13.5 18h.01',
    'M4 9s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z',
    'M6 3l12 12',
  ],
  'beam-join': ['M3 20V9l5-5', 'M8 4h13', 'M3 9l5-5', 'M8 4v5H3', 'M14 9l3 3-3 3'],
  // Trám krovu: příčná vazba – krokve přesahují kleštinu, sloupek pod vrcholem.
  beam: ['M2 18L12 6l10 12', 'M5 14.4h14', 'M12 6v8.4'],
  // Kus trámu v axonometrii, sloupek na patce a madlo na sloupku (sekce Editoru typů – trámy a zábradlí).
  'beam-piece': ['M4 15L15 5l5 2v5L9 21l-5-2z', 'M4 15l5 2 11-10', 'M9 17v4'],
  'rail-post': ['M9 4h6v16H9z', 'M5 20h14'],
  handrail: ['M3 9h18', 'M12 12v1', 'c:12,9,3'],
  'roof-hip': ['M3 6h18v12H3z', 'M3 6l5 6h8l5-6', 'M3 18l5-6', 'M21 18l-5-6'],
  'roof-gable': ['M3 6h18v12H3z', 'M3 12h18'],
  'roof-halfhip': ['M3 6h18v12H3z', 'M6 12h12', 'M3 8l3 4-3 4', 'M21 8l-3 4 3 4'],
  'roof-building': ['M3 4h18v16H3z', 'M6 7h12v10H6z', 'M12 11l2 4h-4z'],
  'roof-shed': ['M3 6h18v12H3z', 'M8 15V9', 'M6 11l2-2 2 2', 'M16 15V9', 'M14 11l2-2 2 2'],
  'slab-polygon': ['M12 3l8 6-3 10H7L4 9z'],
  'slab-rect': ['M4 6h16v12H4z'],
  'slab-rotated': ['M9 3l12 6-6 12L3 15z'],
  'slab-walls': ['M3 3h18v18H3z', 'M6 6h12v12H6z', 'M8.5 8.5h7v7h-7z'],
  'slab-room': ['M3 3h18v18H3z', 'M12 3v8', 'M6 15l3 3 6-6'],
  // Okno: pohled zepředu, rám dělený na 4, parapet.
  window: ['M6 3h12v16H6z', 'M12 3v16', 'M6 11h12', 'M4 21h16'],
  door: ['M6 3h12v18H6z', 'M8 5h8v16', 'c:14,13,0.9', 'M3 21h18'],
  // Otvor: půdorys stěny – dva šrafované kusy stěny, mezi nimi prázdný otvor.
  opening: ['M2 9h7v6H2z', 'M15 9h7v6h-7z', 'M2 13l4-4', 'M4 15l5-5', 'M15 13l4-4', 'M17 15l5-5'],
  dimension: ['M4 7v10', 'M20 7v10', 'M4 12h16', 'M6 14l-2-2 2-2', 'M18 10l2 2-2 2'],
  // Celá stěna: řada tří kót nad stěnou
  'dim-wall': ['M4 5v8', 'M10 6v6', 'M15 6v6', 'M20 5v8', 'M4 9h16', 'M4 17h16v3H4z'],
  angle: ['M4 20L20 20', 'M4 20L16 6', 'M10 20a6 6 0 0 0-1.6-4.1'],
  // Druh úseku řetězu (plovoucí nabídka I)
  'seg-line': ['M5 19L19 5', 'c:5,19,1.2', 'c:19,5,1.2'],
  'seg-tangent': ['M4 18h6a8 8 0 0 0 8-8V5', 'c:10,18,1.2'],
  'seg-arc': ['M4 19A11 11 0 0 1 20 9', 'c:4,19,1.2', 'c:11.5,11.2,1.2', 'c:20,9,1.2'],
  // Metody stěny (info box D)
  'wall-single': ['M4 12h16', 'c:4,12,1.2', 'c:20,12,1.2'],
  // Lichoběžníková stěna (šikmý líc) a stěna z obrysu (STAV-steny-tvar)
  'wall-taper': ['M3 7h18v5L3 17z', 'M2 7h19'],
  'wall-wand': [
    'M4 20L15 9',
    'M14 4v3',
    'M19 9h-3',
    'M17.5 5.5l-2 2',
    'M9 4.5l1.2 1.2',
    'M19.5 14.5l-1.2-1.2',
  ],
  'wall-outline': [
    'M4 6h9l7 6-5 7H4z',
    'c:4,6,1.2',
    'c:13,6,1.2',
    'c:20,12,1.2',
    'c:15,19,1.2',
    'c:4,19,1.2',
  ],
  'wall-chain': ['M4 18l5-10 6 7 5-9', 'c:4,18,1.2', 'c:9,8,1.2', 'c:15,15,1.2', 'c:20,6,1.2'],
  // Referenční čára (info box D): stěna jako pás, čára na líci / v ose / na líci jádra
  'ref-out': ['M3 8h18v9H3z', 'M2 8h17', 'M17 6l2 2-2 2'],
  'ref-mid': ['M3 7h18v10H3z', 'M2 12h17', 'M17 10l2 2-2 2'],
  'ref-in': ['M3 7h18v9H3z', 'M2 16h17', 'M17 14l2 2-2 2'],
  'flip-arrows': ['M12 3v18', 'M8.5 6.5L12 3l3.5 3.5', 'M8.5 17.5L12 21l3.5-3.5'],
  // Úpravy (lišta příkazů B)
  array: ['M3 9h4v6H3z', 'M10 9h4v6h-4z', 'M17 9h4v6h-4z'],
  // Rozmístit: dva krajní stojí u svislic, střední mezi nimi se stejnou mezerou.
  distribute: ['M3 3v18', 'M21 3v18', 'M10 7h4v10h-4z', 'M4.5 12h4', 'M15.5 12h4'],
  align: ['M4 4v16', 'M8 7h12v4H8z', 'M8 14h8v4H8z'],
  trim: ['M4 20V6', 'M4 20h14', 'M8 16V3', 'M8 16h13'],
  // Prodloužit: čára se šipkou dotažená k hraně; Oříznout: přesah za hranou přeškrtnutý (vlastní kresba).
  extend: ['M3 12h12', 'M12 9l3 3-3 3', 'M19 4v16', 'M3 9v6'],
  'trim-element': ['M3 12h9', 'M12 4v16', 'M15 9.5l5 5', 'M20 9.5l-5 5', 'M3 9v6'],
  split: ['M3 12h7', 'M14 12h7', 'M12 4v4', 'M12 16v4', 'M10 9l4 6'],
  // Dvě křídla bez sloupku (Editor typů – Štulp).
  stulp: ['M4 12h16', 'M12 5v4', 'M12 15v4'],
  // Dělit ve výkresu obkladu: plocha (rámeček) a dělicí čára přes ni – svisle, vodorovně, šikmo.
  'divide-v': ['M5 5h14v14H5z', 'M12 2v20'],
  'divide-h': ['M5 5h14v14H5z', 'M2 12h20'],
  'divide-free': ['M5 5h14v14H5z', 'M2 20L22 4'],
  'tile-origin': ['M12 3v6', 'M12 15v6', 'M3 12h6', 'M15 12h6', 'c:12,12,2'],
  brush: ['M14 4l6 6', 'M17 3l4 4-9 9-4-4z', 'M8 12C5 12 4 14 4 17C4 18.5 3.5 19.5 3 20C6 20 11 19 11 15'],
  demolish: ['M3 9h18v6H3z', 'M9 9v6', 'M15 9v6', 'M10 10l4 4', 'M14 10l-4 4'],
  // Aplikace (lišta A)
  paper: ['M5 3h14v18H5z', 'M8 8h8', 'M8 12h8', 'M8 16h5'],
  // Okno a zobrazení (E, G); rohy přiblížení podle Lucide „scan“ (ISC, viz paths-lucide.ts)
  'zoom-all': [...SCAN, 'r:8,8,8,8,1'],
  'zoom-selection': [...SCAN, 'c:12,12,3'],
  'zoom-window': ['c:10,10,6', 'M14.5 14.5L20 20', 'M7 8h6v4H7z'],
  plan: ['M4 4h16v16H4z', 'M4 12h8', 'M12 12v8', 'M14 4v4'],
  'view-new': ['M4 4h12v12H4z', 'M18 13v8', 'M14 17h8'],
  snap: ['c:12,12,3', 'M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4'],
  'cut-plane': ['M3 9l9-5 9 5-9 5z', 'M3 15l9 5 9-5', 'M2 12h20'],
  // 3D – povrchové šrafy: svislá prkna obkladu s posunutými spoji.
  'surface-pattern': [
    'M3 4h18v16H3z',
    'M7.5 4v16',
    'M12 4v16',
    'M16.5 4v16',
    'M3 13h4.5',
    'M12 9h4.5',
    'M16.5 15H21',
  ],
  // 3D – spáry obkladu: obklad na vazbu (řady posunuté o půl dlaždice).
  'tile-joints': [
    'M3 4h18v16H3z',
    'M3 9.5h18',
    'M3 14.5h18',
    'M9 4v5.5',
    'M15 4v5.5',
    'M12 9.5v5',
    'M9 14.5V20',
    'M15 14.5V20',
  ],
  slope: ['M4 18h16V8z', 'M4 14l16-9.5'],
  'slab-edge': ['M3 18h11V6h6v14', 'M3 14h7l3-3V7'],
  'chevron-up': ['M6 15l6-6 6 6'],
  hatch: ['M4 4h16v16H4z', 'M4 12l8-8', 'M4 20L20 4', 'M12 20l8-8'],
  // Spodní lišta (G)
  trace: ['M4 8h12v10H4z', 'M8 4h12v10', 'M8 4v4', 'M16 14h4'],
  guides: ['M3 12h18', 'M12 3v18', 'c:12,12,2'],
  'line-weight': ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  'merge-material': ['M3 6h8v12H3z', 'M13 6h8v12h-8z', 'M11 6h2', 'M11 18h2'],
  isolate: ['M4 6h10v6H4z', 'M10 14h10v4H10z', 'M14 9l3-3'],
  pen: ['M4 20l4-1L19 8l-3-3L5 16z'],
  overrides: ['M4 4h16v16H4z', 'M4 14l6-6 4 4 6-6'],
  detail: ['M4 6h16', 'M4 11h10', 'M4 16h6'],
  reveal: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'c:12,12,3', 'M4 4l16 16'],
  'groups-off': ['M3 5h8v6H3z', 'M13 13h8v6h-8z', 'M7 11v4h6', 'M3 21L21 3'],
  'hide-element': ['M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'M4 7.5l8 4.5 8-4.5', 'M12 12v9', 'M3 3l18 18'],
  // Obsah a sekce (F, F')
  storeys: ['M3 16l9 4 9-4', 'M3 12l9 4 9-4', 'M3 8l9-4 9 4-9 4z'],
  'wall-types': ['M4 4h4v16H4z', 'M10 4h8v16h-8z', 'M18 4h2v16h-2z'],
  materials: ['c:8,8,4', 'c:16,8,4', 'c:12,15,4'],
  hatches: ['M3 3h18v18H3z', 'M3 9l6-6', 'M3 15L15 3', 'M3 21L21 3', 'M9 21l12-12', 'M15 21l6-6'],
  flip: ['M12 3v18', 'M8 8L4 12l4 4', 'M16 8l4 4-4 4'],
  phase: ['M4 20V8l8-4 8 4v12', 'M4 20h16', 'M9 20v-6h6v6', 'M4 12h4'],
  structure: ['M4 6h16v12H4z', 'M9 6v12', 'M15 6v12'],
  // Paleta u uzlu a hrany (koncepce rozhraní, část 2 I)
  'node-move': ['M4 20L15 9', 'c:17,7,2.5', 'M10 4l4 0', 'M19 14v4'],
  disconnect: ['M3 12h6', 'M15 12h6', 'M9 8v8', 'M15 8v8'],
  join: ['M4 18V6h14', 'M8 18V10h10', 'M15 3l3 3-3 3'],
  'node-delete': ['c:12,12,3', 'M5 5l14 14', 'M19 5L5 19'],
  offset: ['M4 16h16', 'M4 8h16', 'M12 15V9', 'M10 11l2-2 2 2'],
  'add-point': ['M3 16h18', 'c:12,16,2.5', 'M12 4v6', 'M9 7h6'],
  curve: ['M3 17c4-10 14-10 18 0', 'c:12,9.5,1.6'],
  card: ['M4 5h16v14H4z', 'M7 9h6', 'M7 13h10', 'M7 16h7'],
  // 3D okno: krychle (Zobrazit ve 3D), krychle s rámečkem výběru (Zobrazit výběr ve 3D).
  // Ořezový kvádr: krychle s úchyty na stěnách.
  'section-box': [
    'M4 8l8-4 8 4v8l-8 4-8-4z',
    'M4 8l8 4 8-4',
    'M12 12v8',
    'M7 13h.01',
    'M17 13h.01',
    'M12 6h.01',
  ],
  // 3D okno: chodec (procházka).
  walk: ['c:13,4.5,1.6', 'M10 21l2-6 3 3v3', 'M12 15l1-6 3 3 3 1', 'M13 9l-3 1-2 3'],
  cube: ['M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'M4 7.5l8 4.5 8-4.5', 'M12 12v9'],
  // Řez: půdorysná značka – konce čáry řezu se šipkami pohledu, mezi nimi tečky.
  section: [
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
  // Výšková kóta: trojúhelník (ČSN) na vodorovné čáře.
  'level-dim': ['M3 15h18', 'M12 15l-5-6h10z'],
  // 2D kresba (základ 22): čára, lomená čára, oblouk se středem (šrafa = ikona „hatch“) – jak vypadají ve výkresu.
  'draft-line': ['M4 18L20 6'],
  'draft-polyline': ['M3 18l5-9 6 6 7-10'],
  'draft-arc': ['M4 19A15 15 0 0 1 19 4', 'M4 19h.01'],
  // Text (písmeno T) a popiska (tečka, odkazová čára se zalomením, polička) – STAV-interier 2, 3.
  'draft-text': ['M5 6h14', 'M12 6v13', 'M9 19h6'],
  'draft-label': ['c:5,18,1.4', 'M5 18l7-9h8', 'M13 6h6'],
  // Metody 2D kresby (info box D): oblouk třemi body / středem, kružnice středem / třemi body.
  'arc-3pt': ['M4 18A10 10 0 0 1 20 10', 'c:4,18,1.2', 'c:10.4,10.6,1.2', 'c:20,10,1.2'],
  'arc-center': ['M18 18A12 12 0 0 0 6 6', 'M6 18h12', 'c:6,18,1.2'],
  'circle-center': ['c:12,12,8', 'M12 12h8', 'c:12,12,1.2'],
  'circle-3pt': ['c:12,12,8', 'c:4,12,1.2', 'c:12,4,1.2', 'c:20,12,1.2'],
  // Panel trámů (schválená maketa A): spoj prvků (Pásek, Kleštiny) a štítek stavu nových prvků.
  'member-joint': ['M5 18h6V9l8-3'],
  'window-types': ['M4 4h5v16H4z', 'M10 4h4v16h-4z', 'M15 4h5v16h-5z'],
  shading: ['M4 3h16v4H4z', 'M6 10h12', 'M6 13h12', 'M6 16h12', 'M4 7v14', 'M20 7v14'],
  'flip-side': ['M12 3v18', 'M9 7L4 17h5z', 'M15 7l5 10h-5z'],
  piece: ['M12 5v14', 'M5 12h14', 'c:12,12,3'],
  'status-tag': ['M4 12l8-8h8v8l-8 8z', 'M16 8v.01'],
  'comp-tag': ['M4 18h6', 'M4 15h6', 'M4 12h6', 'M10 15l6-6', 'M16 9h4', 'M16 6h4'],
  'section-straight': ['M4 12h16', 'M4 8v8', 'M20 8v8'],
  'section-jogged': ['M3 8h8v8h10', 'M3 5v6', 'M21 13v6'],
  // Pohled: domek a šipka pohledu z boku.
  elevation: ['M8 20h14', 'M10 20v-9l5-5 5 5v9', 'M2 14h5', 'M5 12l2 2-2 2'],
  'cube-selection': [
    'M12 6l5 2.8v5.6L12 17.2l-5-2.8V8.8z',
    'M7 8.8l5 2.8 5-2.8',
    'M12 11.6v5.6',
    'M3 7V3h4',
    'M17 3h4v4',
    'M21 17v4h-4',
    'M7 21H3v-4',
  ],
  // Knihovna (Z2): Naposledy použité, značka 2D (A v kroužku), modelové = pravítko, velikost dlaždic.
  history: ['c:12,12,9', 'M12 7v5l3 2'],
  symbol: ['c:12,12,9', 'M8.5 16.5 12 7l3.5 9.5', 'M9.7 13.3h4.6'],
  measure: ['M3 15 15 3l6 6L9 21z', 'M7 11l2 2', 'M10 8l2 2', 'M13 5l2 2'],
  'tiles-small': [
    'r:3,3,5,5,1',
    'r:9.5,3,5,5,1',
    'r:16,3,5,5,1',
    'r:3,9.5,5,5,1',
    'r:9.5,9.5,5,5,1',
    'r:16,9.5,5,5,1',
    'r:3,16,5,5,1',
    'r:9.5,16,5,5,1',
    'r:16,16,5,5,1',
  ],
  'tiles-large': ['r:3,3,8,8,1', 'r:13,3,8,8,1', 'r:3,13,8,8,1', 'r:13,13,8,8,1'],
  library: ['r:3,3,7,7,1', 'r:14,3,7,7,1', 'r:3,14,7,7,1', 'r:14,14,7,7,1'],
} as const;

export const ICONS = {
  ...LUCIDE_ICONS,
  ...OWN_ICONS,
  ...CABINET_ICONS,
  ...CAD_ICONS,
  ...CONTENTS_ICONS,
  ...OSNAP_ICONS,
  ...TEMPLATE_ICONS,
  ...TERRAIN_ICONS,
} as const;
export type IconName = keyof typeof ICONS;
/** Ikony převzaté z Lucide (pro katalog a galerii). */
export const LUCIDE_NAMES: ReadonlySet<string> = new Set(Object.keys(LUCIDE_ICONS));
