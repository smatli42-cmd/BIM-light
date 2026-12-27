// Šablony skříní na začátek (navrh-editor-skrine 2.6, E3): výchozí rozměry a rozdělení přihrádek – skříň
// zůstává živá, vše jde změnit (poučení z KD Max). Vestavěné šablony jsou data; vlastní šablony uživatele
// v knihovně přijdou později (Rozhodl Code). Náhled šablony = obdélníky přihrádek pro obrázek v nabídce.
import type { GridRect } from '../panel-grid/types.ts';
import { ROLE_DEFAULTS } from './roles.ts';
import { layoutSpaces } from './spaces.ts';
import type { CabinetFitting } from './fittings.ts';
import { kitBoards, type KitSpec } from './kit.ts';
import { KIT_TEMPLATES } from './templates-kits.ts';
import { SHELF_TEMPLATES } from './templates-shelves.ts';
import type { Board, Cabinet, CabinetSpace, CorpusParams, SpaceFront, SpaceNode } from './types.ts';

export interface CabinetTemplate {
  readonly key: string;
  readonly name: string;
  /** Kategorie v nabídce Nábytek (catalog.ts). */
  readonly category: string;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly plinth: number;
  /** Spodek nad podlahou (horní kuchyňská skříňka); chybí = beze změny. */
  readonly elevation?: number;
  /** Nosné lišty místo stropu (pod dřez). */
  readonly top?: 'rails';
  /** Výřez pro sifon v zádech (pod dřez, umyvadlo). */
  readonly siphon?: boolean;
  /** Korpus bez zad (E4a): dno, strop a police do plné hloubky. */
  readonly noBack?: boolean;
  /** Posuvné dveře přes celé čelo (vestavěná skříň) s výchozím nastavením. */
  readonly sliding?: boolean;
  /**
   * Skříň bez korpusu, jen z dílců (police, deska na stěnu – E4b): dílce a kování (host = pořadí dílce).
   * Chybí = korpus z rozměrů a přihrádek.
   */
  readonly parts?: readonly TemplatePart[];
  readonly fittings?: readonly (Omit<CabinetFitting, 'id' | 'host'> & { readonly host: number })[];
  /** Lavice, recepční pult (kit.ts): dílce navíc nad korpusem; `corpusHeight` = výška samotné skříňky. */
  readonly kit?: KitSpec;
  readonly corpusHeight?: number;
  /** Kolečka nebo nožky pod dnem místo soklu; `height` je výška i s nimi. */
  readonly underside?: 'caster' | 'foot';
  /** Dílce korpusu, které kus nemá (pult: dno, sokl a záda). */
  readonly removed?: readonly string[];
  readonly spaces: SpaceNode;
}

export type TemplatePart = Omit<Board, 'id' | 'gen' | 'locked' | 'hold'>;

/**
 * Madlo šablony (J5): šablona je data bez modelu, proto zástupné `typeId` „@handleBar:<rozteč>“ –
 * cabinet.fromTemplate ho nahradí typem madla projektu (najde, nebo založí).
 */
export const TEMPLATE_BAR = '@handleBar:';
const bar = (length: number) => ({ typeId: `${TEMPLATE_BAR}${length}` });
const bar160 = bar(160);
const sp = (front: SpaceFront, more: Partial<CabinetSpace> = {}): CabinetSpace => ({
  kind: 'panel',
  shelves: 0,
  front,
  ...(front !== 'none' && front !== 'filler' && { handle: bar160 }),
  ...more,
});
const split = (dir: 'cols' | 'rows', children: SpaceNode[], sizes?: (number | null)[]): SpaceNode => ({
  kind: 'split',
  dir,
  sizes: sizes ?? children.map(() => null),
  children,
  bar: null,
});

export const CABINET_TEMPLATES: readonly CabinetTemplate[] = [
  {
    key: 'doors',
    category: 'wardrobe',
    name: 'Skříň s dvířky',
    width: 800,
    height: 2000,
    depth: 600,
    plinth: 80,
    spaces: sp('doors', { shelves: 4 }),
  },
  {
    key: 'wardrobe',
    category: 'wardrobe',
    name: 'Šatní skříň (tyč + police)',
    ...{ width: 1000, height: 2200, depth: 600, plinth: 80 },
    spaces: split(
      'rows',
      [
        sp('doors'),
        split('cols', [
          sp('door', { hinge: 'left', rails: [{ id: 't1', kind: 'fixed' }] }),
          sp('door', { hinge: 'right', shelves: 5 }),
        ]),
      ],
      [350, null],
    ),
  },
  {
    key: 'sliding',
    category: 'wardrobe',
    name: 'Vestavěná s posuvnými dveřmi',
    ...{ width: 1800, height: 2400, depth: 650, plinth: 80, sliding: true },
    spaces: split('cols', [sp('none', { rails: [{ id: 't1', kind: 'fixed' }] }), sp('none', { shelves: 5 })]),
  },
  {
    key: 'attic',
    category: 'wardrobe',
    name: 'Podkrovní (pod šikminu)',
    ...{ width: 1600, height: 1300, depth: 600, plinth: 80 },
    spaces: split('cols', [
      sp('door', { hinge: 'left', shelves: 2 }),
      sp('door', { hinge: 'right', shelves: 2 }),
      sp('door', { hinge: 'right', shelves: 2 }),
    ]),
  },
  {
    key: 'kitchen-base',
    category: 'kitchen-base',
    name: 'Kuchyňská spodní',
    ...{ width: 600, height: 850, depth: 560, plinth: 100 },
    spaces: split(
      'rows',
      [sp('drawers', { drawers: 1 }), sp('door', { hinge: 'left', shelves: 1 })],
      [140, null],
    ),
  },
  {
    key: 'kitchen-sink',
    category: 'kitchen-base',
    name: 'Kuchyňská pod dřez',
    ...{ width: 600, height: 850, depth: 560, plinth: 100, top: 'rails', siphon: true },
    // Nahoře falešné čelo před vanou dřezu, dole zásuvka zkrácená před sifon (Blum).
    spaces: split('rows', [sp('filler'), sp('drawers', { drawers: 1, drawerDepth: 300 })], [140, null]),
  },
  {
    key: 'kitchen-upper',
    category: 'kitchen-upper',
    name: 'Kuchyňská horní',
    ...{ width: 600, height: 720, depth: 320, plinth: 0, elevation: 1450 },
    spaces: sp('door', { hinge: 'left', shelves: 2 }),
  },
  {
    key: 'chest',
    category: 'chest',
    name: 'Komoda se zásuvkami',
    ...{ width: 800, height: 900, depth: 450, plinth: 80 },
    spaces: sp('drawers', { drawers: 4, handle: bar(128) }),
  },
  {
    // Pod desku stolu 720 až 750 mm: korpus i s kolečky 600, šířka 420, nahoře nízká zásuvka na drobnosti.
    key: 'pedestal',
    category: 'chest',
    name: 'Kontejner ke stolu (na kolečkách)',
    ...{ width: 420, height: 600, depth: 560, plinth: 0, underside: 'caster' as const },
    spaces: sp('drawers', { drawers: 3, drawerHeights: [5, 5, 3], handle: bar(128) }),
  },
  ...SHELF_TEMPLATES,
  ...KIT_TEMPLATES,
];

export const cabinetTemplate = (key: string) => CABINET_TEMPLATES.find((t) => t.key === key) ?? null;

/** Korpus šablony (police a dvířka korpusu nulové – obsah je v přihrádkách). */
export const templateCorpus = (t: CabinetTemplate): CorpusParams => ({
  width: t.width,
  height: t.corpusHeight ?? t.height,
  depth: t.depth,
  plinth: t.plinth,
  shelves: 0,
  doors: 0,
  ...(t.top && { top: t.top }),
});

export interface CabinetTemplatePreview {
  readonly width: number;
  readonly height: number;
  readonly spaces: readonly { readonly rect: GridRect; readonly panel: CabinetSpace }[];
  readonly bars: readonly GridRect[];
}

/** Dílec v pohledu zepředu (x, z). */
function frontRectOf(b: Omit<TemplatePart, 'gen'>): GridRect {
  const dx = b.orientation === 'side' ? b.thickness : b.length;
  const dz = b.orientation === 'flat' ? b.thickness : b.width;
  return { x0: b.x, x1: b.x + dx, z0: b.z, z1: b.z + dz };
}

/** Obdélníky přihrádek a příček šablony (mm, z od spodku) pro obrázek v nabídce. */
export function cabinetTemplatePreview(t: CabinetTemplate): CabinetTemplatePreview {
  // Skříň z dílců: dílce v pohledu zepředu (x, z).
  if (t.parts) {
    const bars = t.parts.map(frontRectOf);
    return { width: t.width, height: t.height, spaces: [], bars };
  }
  const corpus = templateCorpus(t);
  const lay = layoutSpaces(corpus, t.spaces, (r) => ROLE_DEFAULTS[r].thickness);
  const roles = ROLE_DEFAULTS as Cabinet['roles'];
  const extra = t.kit ? kitBoards(corpus, roles, t.kit, lay.panels).map(frontRectOf) : [];
  return {
    width: t.width,
    height: t.height,
    spaces: lay.panels.map((p) => ({ rect: p.rect, panel: p.panel })),
    bars: [...lay.bars.map((b) => b.rect), ...extra],
  };
}
