// Knihovna šablon oken a dveří (rozbor část 4): typ v projektu je kopie šablony s odkazem na původ
// (základ 21). Rozměry jsou běžné české (stavební otvor), vše vymyšlené, bez výrobců.
import { panel, split, type GridNode } from '../panel-grid/types.ts';
import { EMPTY_PROPS, STRAIGHT, type WindowKind, type WindowShape, type WindowType } from './types.ts';

export const WINDOW_LIBRARY_ID = 'bim-light-okna';

export interface WindowTemplate {
  readonly key: string;
  readonly name: string;
  readonly kind: WindowKind;
  readonly description: string;
  readonly width: number;
  readonly height: number;
  readonly sill: number;
  readonly grid: GridNode;
  readonly shape?: WindowShape;
  readonly railing?: number;
  readonly frame?: Partial<WindowType['frame']>;
  readonly threshold?: number;
}

const os = panel('tilt-turn');
const door = (hinge: 'left' | 'right' = 'left', fill: 'solid' | 'glass' = 'solid') =>
  panel('door', hinge, fill);

export const WINDOW_TEMPLATES: readonly WindowTemplate[] = [
  {
    key: 'okno-1k',
    name: 'Okno jednokřídlé',
    kind: 'window',
    description: 'Jedno otvíravě-sklopné křídlo.',
    width: 900,
    height: 1200,
    sill: 900,
    grid: os,
  },
  {
    key: 'okno-2k',
    name: 'Okno dvoukřídlé se sloupkem',
    kind: 'window',
    description: 'Dvě křídla, pevný sloupek uprostřed.',
    width: 1500,
    height: 1500,
    sill: 900,
    grid: split('cols', [panel('turn', 'left'), panel('tilt-turn', 'right')]),
  },
  {
    key: 'okno-stulp',
    name: 'Okno dvoukřídlé se štulpem',
    kind: 'window',
    description: 'Dvě křídla bez sloupku (štulp).',
    width: 1500,
    height: 1500,
    sill: 900,
    grid: split('cols', [panel('turn', 'left'), panel('tilt-turn', 'right')], [null, null], 0),
  },
  {
    key: 'okno-3d',
    name: 'Okno trojdílné s nadsvětlíkem',
    kind: 'window',
    description: 'Nadsvětlík sklopný, dole tři křídla.',
    width: 2100,
    height: 1800,
    sill: 800,
    grid: split(
      'rows',
      [panel('tilt'), split('cols', [panel('turn', 'left'), panel('fixed'), panel('tilt-turn', 'right')])],
      [450, null],
    ),
  },
  {
    key: 'okno-pevne',
    name: 'Okno pevné',
    kind: 'window',
    description: 'Pevné zasklení v rámu.',
    width: 1200,
    height: 1200,
    sill: 900,
    grid: panel('fixed'),
  },
  {
    key: 'okno-francouzske',
    name: 'Okno francouzské',
    kind: 'window',
    description: 'Do podlahy, se zábradlím 1000 mm (ČSN 74 3305).',
    width: 1000,
    height: 2250,
    sill: 0,
    grid: os,
    railing: 1000,
  },
  {
    key: 'okno-oblouk',
    name: 'Okno půlkruhové',
    kind: 'window',
    description: 'Půlkruhové nadpraží, pevný oblouk nad křídlem.',
    width: 1000,
    height: 1800,
    sill: 900,
    grid: split('rows', [panel('fixed'), os], [500, null]),
    shape: { kind: 'arch' },
  },
  {
    key: 'okno-kulate',
    name: 'Okno kulaté',
    kind: 'window',
    description: 'Kruhové pevné okno.',
    width: 800,
    height: 800,
    sill: 1200,
    grid: panel('fixed'),
    shape: { kind: 'round' },
  },
  {
    key: 'okno-sikme',
    name: 'Okno šikmé (pod střechou)',
    kind: 'window',
    description: 'Šikmá horní hrana, pevné.',
    width: 1200,
    height: 1500,
    sill: 900,
    grid: panel('fixed'),
    shape: { kind: 'slope', rise: 500, high: 'left' },
  },
  {
    key: 'dvere-balkonove',
    name: 'Dveře balkonové',
    kind: 'door',
    description: 'Prosklené otvíravě-sklopné, do podlahy.',
    width: 900,
    height: 2250,
    sill: 0,
    grid: os,
    threshold: 20,
  },
  {
    key: 'hs-portal',
    name: 'HS portál',
    kind: 'door',
    description: 'Zdvižně-posuvné křídlo a pevné pole.',
    width: 3000,
    height: 2250,
    sill: 0,
    grid: split('cols', [panel('lift-slide', 'right'), panel('fixed-sash')]),
    threshold: 20,
  },
  {
    key: 'dvere-1k',
    name: 'Dveře jednokřídlé',
    kind: 'door',
    description: 'Plné otvíravé, ocelová zárubeň 80/197.',
    width: 900,
    height: 2000,
    sill: 0,
    grid: door(),
    frame: { width: 50, depth: 100, color: '#e8e8e8', sash: 0 },
  },
  {
    key: 'dvere-sklo',
    name: 'Dveře prosklené',
    kind: 'door',
    description: 'Otvíravé s prosklením.',
    width: 900,
    height: 2000,
    sill: 0,
    grid: door('left', 'glass'),
    frame: { width: 50, depth: 100, color: '#e8e8e8', sash: 120 },
  },
  {
    key: 'dvere-svetlik',
    name: 'Dveře s nadsvětlíkem',
    kind: 'door',
    description: 'Otvíravé, nahoře pevný světlík.',
    width: 900,
    height: 2600,
    sill: 0,
    grid: split('rows', [panel('fixed'), door()], [550, null]),
    frame: { width: 50, depth: 100, color: '#e8e8e8', sash: 0 },
  },
  {
    key: 'dvere-bocni',
    name: 'Dveře s bočním světlíkem',
    kind: 'door',
    description: 'Otvíravé, vedle pevný prosklený díl.',
    width: 1400,
    height: 2000,
    sill: 0,
    grid: split('cols', [door(), panel('fixed')], [null, 450]),
    frame: { width: 50, depth: 100, color: '#e8e8e8', sash: 0 },
  },
  {
    key: 'dvere-2k',
    name: 'Dveře dvoukřídlé',
    kind: 'door',
    description: 'Dvě otvíravá křídla (štulp).',
    width: 1500,
    height: 2000,
    sill: 0,
    grid: split('cols', [door('left'), door('right')], [null, null], 0),
    frame: { width: 50, depth: 100, color: '#e8e8e8', sash: 0 },
  },
  {
    key: 'dvere-posuvne',
    name: 'Dveře posuvné',
    kind: 'door',
    description: 'Posuvné křídlo po stěně.',
    width: 900,
    height: 2000,
    sill: 0,
    grid: panel('door-slide', 'right', 'solid'),
    frame: { width: 50, depth: 100, color: '#e8e8e8', sash: 0 },
  },
  {
    key: 'dvere-vchodove',
    name: 'Dveře vchodové',
    kind: 'door',
    description: 'Plné, s bočním světlíkem, otvírání ven.',
    width: 1450,
    height: 2200,
    sill: 0,
    grid: split('cols', [panel('fixed'), door('right')], [450, null]),
    frame: { width: 80, depth: 90, color: '#3b3b3b', sash: 0 },
    threshold: 20,
  },
];

export const templateByKey = (key: string): WindowTemplate | undefined =>
  WINDOW_TEMPLATES.find((t) => t.key === key);

const DEFAULT_FRAME = { width: 80, depth: 90, color: '#f2f2f2', materialName: 'plast', sash: 70 };

/** Nový typ ze šablony (bez id a značky – doplní příkaz). */
export function typeFromTemplate(t: WindowTemplate): Omit<WindowType, 'id' | 'mark'> {
  const isDoor = t.kind === 'door';
  const glazedDoor = isDoor && t.grid.kind === 'panel' && t.grid.op !== 'door';
  return {
    kind: t.kind,
    ifcClass: isDoor ? 'IfcDoorType' : 'IfcWindowType',
    name: t.name,
    library: { libraryId: WINDOW_LIBRARY_ID, itemId: t.key, version: 1 },
    width: t.width,
    height: t.height,
    joint: isDoor && !glazedDoor && t.frame ? 0 : 10,
    sill: t.sill,
    shape: t.shape ?? { kind: 'rect' },
    frame: { ...DEFAULT_FRAME, ...(isDoor ? { materialName: 'ocel' } : {}), ...t.frame },
    grid: t.grid,
    placement: { ref: 'center', offset: 0 },
    reveals: { exterior: STRAIGHT, interior: STRAIGHT },
    sills: {
      inner: { on: t.sill > 0, overhang: 30, thickness: 25 },
      outer: { on: t.sill > 0, overhang: 50 },
    },
    door: { leaf: 40, threshold: t.threshold ?? 0 },
    railing: t.railing ?? 0,
    props: EMPTY_PROPS,
  };
}
