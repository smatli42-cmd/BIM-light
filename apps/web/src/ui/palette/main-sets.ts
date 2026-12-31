// Sady palety C podle schválené makety (revize rozhraní R3, varianta B, app1.js PAL): půdorys a řez (model),
// výkres (sheet), Editor 2D (d2) a razítko. Názvy, ikony a pořadí jsou z makety; klíč tlačítka `tool-<nástroj>`
// je stejný jako v layout/tool-defs.ts (testy a nápověda). Akci dodá MainPalette / paleta okna podle `tool`.
import { flag } from '../../flags.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { IconName } from '../icons/paths.ts';
import type { PalGroup, PalSet, PalTool } from './pal-model.ts';

const t = (tool: ToolId, label: string, icon: IconName): PalTool => ({
  id: `tool-${tool}`,
  label,
  icon,
  tool,
});
/** Rodina nástrojů kreslení: klik na ikonu rovnou zapne první nástroj (maketa: fam → tool = základ rodiny). */
const fam = (id: string, label: string, family: readonly PalTool[]): PalTool => ({
  id,
  label,
  family,
  arm: true,
});

/**
 * Nástroj s nabídkou příbuzných položek, které maketa nevypsala (Knihovna nábytku, kóty 2D): klik zapne
 * nástroj a ukáže nabídku, ať jsou dostupné i v rozbalené paletě a ikon nepřibude (Rozhodl Code R3).
 */
const withMenu = (x: PalTool, ...more: readonly PalTool[]): PalTool => ({
  ...x,
  arm: true,
  menu: [x, ...more],
});

export const SELECT: PalTool = t('select', 'Výběr', 'select');

/** Kreslit 2D (D2 makety): stejné čtyři rodiny v půdorysu, na výkrese, v Editoru 2D i v razítku. */
export const DRAW_FAMILIES: readonly PalTool[] = [
  fam('line', 'Čára', [
    t('draftLine', 'Čára', 'draft-line'),
    t('draftPolyline', 'Řetězová čára', 'draft-polyline'),
    t('draftLineTT', 'Tečna ke kružnicím', 'cad-line-tt'),
    t('draftSpline', 'Volná křivka', 'cad-spline'),
  ]),
  fam('arc', 'Oblouk a kružnice', [
    t('draftArc', 'Oblouk', 'draft-arc'),
    t('draftArcTangent', 'Tečný oblouk', 'cad-arc-tangent'),
    t('draftCircle', 'Kružnice', 'circle-center'),
    t('draftCircleTTR', 'Kružnice tečná', 'cad-circle-ttr'),
    t('draftEllipse', 'Elipsa', 'cad-ellipse'),
  ]),
  fam('rect', 'Obdélník', [
    t('draftRect', 'Obdélník', 'rect'),
    t('draftPolygon', 'Mnohoúhelník', 'cad-polygon'),
  ]),
  fam('hatch', 'Šrafa', [
    t('draftHatch', 'Šrafa', 'hatch'),
    t('draftHatchPick', 'Šrafa klikem do oblasti', 'cad-hatch-pick'),
  ]),
];

const DRAW: PalGroup = { id: 'draw', name: 'Kreslit 2D', tools: DRAW_FAMILIES };

/** Knihovna nábytku: jen v nabídce rodiny Nábytek, otevře přehled Nový kus nábytku. */
export const FURNITURE_LIB: PalTool = {
  id: 'pal-furniture-lib',
  label: 'Knihovna nábytku…',
  icon: 'contents',
  action: 'furniture-lib',
};

/** Terén: v maketě poslední v Modelovat; bez terénu otevře průvodce, s terénem ho vybere. */
const TERRAIN: PalTool = { id: 'tool-terrain', label: 'Terén', icon: 'terrain', action: 'terrain' };

/** Založit pod stěnami…: v rodině Základy, otevře okno zakládání celého domu. */
export const FOUNDATION_WALLS: PalTool = {
  id: 'pal-foundation-walls',
  label: 'Založit pod stěnami…',
  icon: 'footing-walls',
  action: 'foundation-walls',
};

/** Celá stěna (návrhy 12-30 A7): nástroj Kóta rovnou s volbou „Celou stěnu“; jen v nabídce. */
export const DIM_WALL: PalTool = {
  id: 'pal-dim-wall',
  label: 'Celá stěna',
  icon: 'dim-wall',
  action: 'dim-wall',
};

const MODEL_GROUP: PalGroup = {
  id: 'model',
  name: 'Modelovat',
  tools: [
    t('wall', 'Stěna', 'wall'),
    t('window', 'Okno', 'window'),
    t('door', 'Dveře', 'door'),
    t('opening', 'Otvor', 'opening'),
    t('slab', 'Deska', 'slab'),
    // Bez přepínače zůstává Podhled samotný nástroj; s ním klik zapne pořád Podhled a ukáže i kaslík.
    flag('kaslik')
      ? fam('ceiling', 'Podhled', [
          t('ceiling', 'Podhled', 'ceiling'),
          t('beamBox', 'Kaslík na trám', 'ceiling'),
        ])
      : t('ceiling', 'Podhled', 'ceiling'),
    fam('foundation', 'Základy', [
      t('footing', 'Pas', 'footing'),
      t('footingPad', 'Patka', 'footing-pad'),
      t('footingOpening', 'Prostup základem', 'footing-opening'),
      FOUNDATION_WALLS,
    ]),
    fam('roof', 'Střecha', [
      t('roof', 'Střecha', 'roof'),
      t('dormer', 'Vikýř', 'dormer'),
      t('roofWindow', 'Střešní okno', 'roof-window'),
      t('drain', 'Vpusť', 'drain'),
    ]),
    fam('stair', 'Schodiště', [t('stair', 'Schodiště', 'stair'), t('railing', 'Zábradlí', 'railing')]),
    t('beam', 'Trám', 'beam'),
    t('room', 'Místnost', 'room'),
    {
      ...fam('furniture', 'Nábytek', [
        // První je přehled druhů s obrázky, prázdný korpus je v něm (menu nábytku E4).
        t('newFurniture', 'Nový kus nábytku', 'cabinet'),
        withMenu(t('item', 'Předmět', 'item'), FURNITURE_LIB),
        // Elektro (E2a) v maketě chybí; jako komponenta v Revitu je v rodině Nábytek, ať paleta má řádky
        // makety a sbaluje se v týchž výškách (Rozhodl Code R3).
        t('electro', 'Elektro', 'electro'),
      ]),
      quiet: true,
    },
    t('fixture', 'Zařizovací předměty', 'fixture'),
    TERRAIN,
  ],
};

const DOC_GROUP: PalGroup = {
  id: 'doc',
  name: 'Dokumentovat',
  tools: [
    t('section', 'Řez a pohled', 'section'),
    fam('dim', 'Kóta', [
      // Kóty 2D ze seznamu PALETTE, které maketa nevypsala, jsou v nabídce Kóty – žádný nástroj nezmizí.
      withMenu(
        t('dimension', 'Kóta', 'dimension'),
        DIM_WALL,
        t('draftDimAligned', 'Zarovnaná kóta 2D', 'cad-dim-aligned'),
        t('draftDimAngle', 'Úhel 2D', 'cad-dim-angle'),
        t('draftDimValue', 'Přepsat hodnotu kóty', 'cad-dim-value'),
      ),
      t('angle', 'Úhel', 'angle'),
      t('levelDim', 'Výšková kóta', 'level-dim'),
      t('draftDimRadius', 'Poloměr', 'cad-dim-radius'),
      t('draftDimDiameter', 'Průměr', 'cad-dim-diameter'),
      t('draftDimArc', 'Délka oblouku', 'cad-dim-arc'),
    ]),
    fam('label', 'Popis', [
      t('compositionTag', 'Popis skladby', 'comp-tag'),
      t('draftLabel', 'Popiska', 'draft-label'),
      t('draftText', 'Text', 'draft-text'),
    ]),
  ],
};

/** Půdorys, řez a 3D: Modelovat, Dokumentovat, Kreslit 2D. */
// Značka 2D (Z1) je poslední nástroj Kreslit 2D v hlavním okně: skupina má 13 nástrojů, lichý počet nechává
// ve dvousloupcové mřížce volné místo, takže paleta zůstává ve výškách makety a nic se nesbalí navíc.
const DRAW_WITH_SYMBOL: PalGroup = {
  ...DRAW,
  tools: [...DRAW.tools, t('symbol', 'Značka 2D', 'symbol-2d')],
};

export const MODEL_SET: PalSet = { select: SELECT, groups: [MODEL_GROUP, DOC_GROUP, DRAW_WITH_SYMBOL] };

/** Výkres: Na výkres (pohled, výkaz, kóta, popis) a Kreslit 2D; palety uvnitř papíru zmizí. */
export const SHEET_SET: PalSet = {
  select: SELECT,
  groups: [
    {
      id: 'sheet',
      name: 'Na výkres',
      tools: [
        { id: 'pal-sheet-view', label: 'Umístit pohled', icon: 'view-new', action: 'place-view' },
        { id: 'pal-sheet-table', label: 'Umístit výkaz', icon: 'table', action: 'place-table' },
        t('draftDimAligned', 'Kóta', 'dimension'),
        fam('label', 'Popis', [
          t('draftText', 'Text', 'draft-text'),
          t('draftLabel', 'Popiska', 'draft-label'),
        ]),
      ],
    },
    DRAW,
  ],
};
