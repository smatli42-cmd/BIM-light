// Podprvky kresby (pokyn uživatele 2026-11-30, základy 26, 27, 30, 31): co z prvku je ve stylu vidět –
// zapínatelné položky jako data (katalog), ne natvrdo v kódu. Styl je má v `parts`, pohled je může místně
// upravit (`local.parts` = „upraveno“). Chybějící položka = výchozí podle podrobnosti (hrubá = Studie,
// střední / jemná = Projekt), proto starší styly kreslí beze změny a migrace není potřeba.
// Další prvky (stěny, desky, krov…) se přidají jen řádkem do katalogu.
import type { DisplaySettings } from './types.ts';
import type { GraphicView } from '../view/types.ts';
import { detailOf, styleOfView } from '../view/effective.ts';

export interface DrawingPart {
  readonly key: string;
  /** Skupina v panelu (Okna a dveře, …). */
  readonly group: string;
  readonly label: string;
  /** Co položka kreslí (pro AI a nápovědu). */
  readonly description: string;
  /** Výchozí stav ve Studii (hrubá podrobnost) a v Projektu (střední / jemná). */
  readonly study: boolean;
  readonly project: boolean;
}

export const DRAWING_PARTS: readonly DrawingPart[] = [
  {
    key: 'window.planSwing',
    group: 'Okna a dveře',
    label: 'Křídlo a oblouk otvírání dveří v půdorysu',
    description:
      'Půdorys: dveřní křídlo otevřené o 90° s obloukem otvírání, posuvné křídlo se šipkou (ČSN 01 3420).',
    study: true,
    project: true,
  },
  {
    key: 'window.planHardware',
    group: 'Okna a dveře',
    label: 'Kování v půdorysu',
    description: 'Půdorys: klika / madlo u křídla na straně proti závěsům.',
    study: false,
    project: true,
  },
  {
    key: 'window.viewOpening',
    group: 'Okna a dveře',
    label: 'Směr otevírání v pohledu',
    description:
      'Pohled, fasáda, řez: značka otevírání podle ČSN 01 3420 – trojúhelník vrcholem k závěsům, sklopné ' +
      'vrcholem dolů, posuvné šipka; plně při otvírání k pozorovateli, čárkovaně od něj. Ve Studii jen hlavní ' +
      'směr (otevíravě-sklopné jen otevíravé).',
    study: true,
    project: true,
  },
  {
    key: 'window.viewHardware',
    group: 'Okna a dveře',
    label: 'Kování v pohledu',
    description: 'Pohled, fasáda, řez: klika / madlo / koule na křídle (ze strany, kde kování je).',
    study: false,
    project: true,
  },
  {
    key: 'window.sills',
    group: 'Okna a dveře',
    label: 'Parapety',
    description: 'Vnitřní a vnější parapet v půdorysu a v pohledu.',
    study: false,
    project: true,
  },
  {
    key: 'window.tag',
    group: 'Okna a dveře',
    label: 'Popiska okna (O01)',
    description:
      'Půdorys: kroužek s označením okna (O01, O02… podle pořadí přidání, jde přepsat) před vnějším lícem ' +
      's odkazovou čarou do okna; kroužek jde táhnout.',
    study: false,
    project: true,
  },
  {
    key: 'window.doorLabel',
    group: 'Okna a dveře',
    label: 'Popiska dveří (šířka / výška)',
    description:
      'Půdorys: čára středem dveří přes tloušťku stěny, nad ní šířka dveří (průchod mezi zárubní), pod ní ' +
      'výška otvoru.',
    study: false,
    project: true,
  },
  {
    key: 'window.doorTag',
    group: 'Okna a dveře',
    label: 'Označení dveří (D01)',
    description: 'Půdorys: kroužek s označením dveří (D01, D02…) jako u oken; ve výchozím stavu vypnuté.',
    study: false,
    project: false,
  },
  // Kóty oken a dveří (ČSN 01 3420, dimension/opening-text.ts): co se ukazuje u kóty šířky otvoru.
  {
    key: 'dimension.openingHeight',
    group: 'Kóty oken a dveří',
    label: 'Výška otvoru pod kótovací čarou',
    description: 'Půdorys: kóta šířky okna má pod kótovací čarou výšku otvoru (nad čarou šířka).',
    study: true,
    project: true,
  },
  {
    key: 'dimension.openingSill',
    group: 'Kóty oken a dveří',
    label: 'Parapet v závorce u kóty',
    description: 'Půdorys: za výškou otvoru v závorce výška parapetu od podlahy podlaží – „1 980 (850)“.',
    study: false,
    project: true,
  },
  {
    key: 'dimension.openingLevels',
    group: 'Kóty oken a dveří',
    label: 'Výškové kóty parapetu a nadpraží',
    description: 'Řez a pohled: výškové kóty parapetu a nadpraží oken a dveří (levelDim.openings).',
    study: false,
    project: true,
  },
  // Výkres krovu (S4d, česká praxe – půdorys krovu a příčná vazba s pozicemi prvků; beam/tags.ts).
  {
    key: 'beam.tag',
    group: 'Krov',
    label: 'Značka prvku krovu (číslo pozice)',
    description:
      'Půdorys a řez: kroužek s číslem pozice prvku krovu (stejné číslo jako v Kusovníku krovu); u sloupku ' +
      'v půdorysu vedle s odkazovou čarou. Zapíná ho výkres Půdorys krovu (roofFrame.drawings).',
    study: false,
    project: false,
  },
  {
    key: 'beam.label',
    group: 'Krov',
    label: 'Popis prvku krovu (název a průřez)',
    description: 'Půdorys a řez: podél prvku název a průřez, např. „krokev 100/160“.',
    study: false,
    project: false,
  },
  // Místnosti (pokyn uživatele 2026-11-30, room/leader.ts).
  {
    key: 'room.tagLeader',
    group: 'Místnosti',
    label: 'Odkaz popisky místnosti',
    description:
      'Půdorys: odkazová čára od razítka místnosti (posunutého vedle malé místnosti) do místnosti, rovná ' +
      'nebo lomená, na konci tečka / šipka. Zapíná se u místnosti (room.setTagLeader); tady jde hromadně skrýt.',
    study: true,
    project: true,
  },
];

export const DRAWING_PART_KEYS = DRAWING_PARTS.map((p) => p.key);

const byKey = new Map(DRAWING_PARTS.map((p) => [p.key, p]));
export const drawingPart = (key: string): DrawingPart | undefined => byKey.get(key);

/** Výchozí stav položky pro podrobnost (hrubá = Studie, jinak Projekt). */
export function partDefault(key: string, coarse: boolean): boolean {
  const p = byKey.get(key);
  if (!p) throw new Error(`Neznámá položka kresby ${key}`);
  return coarse ? p.study : p.project;
}

/** Je položka kresby v pohledu vidět? Místní úprava pohledu > styl > výchozí podle podrobnosti. */
export function partVisible(display: DisplaySettings, view: GraphicView, key: string): boolean {
  const local = view.local.parts?.[key];
  if (local !== undefined) return local;
  const own = styleOfView(display, view).parts?.[key];
  if (own !== undefined) return own;
  return partDefault(key, detailOf(display, view) === 'coarse');
}

/** Všechny položky s účinným stavem v pohledu (panel, dotaz pro AI). */
export const partsOfView = (display: DisplaySettings, view: GraphicView) =>
  DRAWING_PARTS.map((p) => ({ ...p, visible: partVisible(display, view, p.key) }));
