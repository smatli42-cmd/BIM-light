// Řádky tabulky základu 7 – prvky stavby: stěna, deska, střecha, trám, schodiště, zábradlí a generátory
// na střeše (krov, vikýř). Sloupce popisuje kind-types.ts.
import { PLAIN_RULES, type CrossRules } from './kind-types.ts';

export const BUILD_KINDS = {
  wall: {
    ...PLAIN_RULES,
    sectionJoin: { order: 3, resolve: false },
    part: 'elements',
    category: 'wall',
    home: 'storey',
    heightBound: true,
    typePart: 'wallTypes',
    selectionKey: 'wallIds',
    groupMember: 'wall',
    viewHide: 'self',
    dimensionFaces: ['ref', 'opp', 'axis', 'start', 'end'],
    lengthDimension: true,
    angularDimension: true,
    lockable: true,
    snaps: ['endpoint', 'intersection', 'midpoint', 'center', 'quadrant', 'face', 'axis'],
    offsettable: true,
    onDelete: ['dimensions', 'connections', 'openings', 'tags', 'electro'],
    hosts: ['wall', 'opening', 'electro'],
  },
  /** Deska (D1, D3): s deskou zaniknou její otvory (otvor bez hostitele); kóty k hranám přijdou s D4. */
  slab: {
    ...PLAIN_RULES,
    sectionJoin: { order: 4, resolve: false },
    part: 'elements',
    category: 'slab',
    home: 'storey',
    typePart: 'slabTypes',
    selectionKey: 'slabIds',
    groupMember: 'slab',
    viewHide: 'self',
    snaps: ['endpoint', 'midpoint'],
    onDelete: ['openings'],
    hosts: ['slabOpening', 'drain'],
  },
  /** Střecha (rozhodnutí 11, S1): roviny se počítají; nese krov, vikýře a otvory (střešní okna). */
  roof: {
    ...PLAIN_RULES,
    sectionJoin: { order: 3, resolve: false },
    part: 'elements',
    category: 'roof',
    home: 'storey',
    typePart: 'roofTypes',
    selectionKey: 'roofIds',
    groupMember: 'roof',
    viewHide: 'self',
    snaps: ['endpoint', 'midpoint'],
    onDelete: ['openings'],
    hosts: ['slabOpening', 'roofFrame', 'dormer'],
  },
  /** Trám krovu (rozhodnutí 11, S4a): body osy se přichytávají. */
  beam: {
    ...PLAIN_RULES,
    part: 'elements',
    category: 'beam',
    home: 'storey',
    typePart: 'beamTypes',
    selectionKey: 'beamIds',
    groupMember: 'beam',
    viewHide: 'self',
    snaps: ['endpoint', 'midpoint'],
  },
  /**
   * Schodiště (katalog-schodiste S1): zadaná čára + vazba výšky; zábradlí, která jsou jen na něm, a otvor
   * ve stropě, který vyřízlo, jdou a zanikají s ním (stair/follow.ts, railing/follow.ts).
   */
  stair: {
    ...PLAIN_RULES,
    sectionJoin: { order: 2, resolve: true },
    part: 'stairs',
    category: 'stair',
    home: 'storey',
    heightBound: true,
    typePart: 'stairTypes',
    selectionKey: 'stairIds',
    groupMember: 'stair',
    viewHide: 'self',
    hosts: ['railing'],
  },
  /** Zábradlí (S3): volné úseky trasy se posouvají, úseky na schodišti a hraně desky jdou za hostitelem. */
  railing: {
    ...PLAIN_RULES,
    part: 'railings',
    category: 'railing',
    home: 'storey',
    typePart: 'railingTypes',
    selectionKey: 'railingIds',
    groupMember: 'railing',
    viewHide: 'self',
  },
  /** Skříň na míru (návrh nábytku N1): sestava dílců v lokální soustavě; volně osazená, bez hostitele. */
  cabinet: {
    ...PLAIN_RULES,
    part: 'cabinets',
    category: 'furniture',
    home: 'storey',
    selectionKey: 'cabinetIds',
    groupMember: 'cabinet',
    viewHide: 'self',
  },
  /** Předmět – volný nábytek (návrh volného nábytku P1): kus se šablonou; typ = výchozí parametry a materiály. */
  item: {
    ...PLAIN_RULES,
    part: 'items',
    category: 'furniture',
    home: 'storey',
    typePart: 'itemTypes',
    selectionKey: 'itemIds',
    groupMember: 'item',
    seating: true,
    viewHide: 'self',
  },
  /**
   * Pracovní deska (E4e): obrys ze skříněk pod ní, posun = posun jejích skříněk (movers-worktop.ts);
   * se skříňkami zaniká (worktop/follow.ts), proto žádné kaskády při mazání. Do skupiny jde se svými
   * skříňkami (E4f / 3, group/worktops.ts).
   */
  worktop: {
    ...PLAIN_RULES,
    part: 'worktops',
    category: 'furniture',
    home: 'storey',
    selectionKey: 'worktopIds',
    groupMember: 'worktop',
    viewHide: 'self',
  },
  /**
   * Základ (návrh základů, etapa Z1): obrys se počítá ze stěny a jejích napojení, posun ho osamostatní
   * (movers-footing.ts). V řezu prochází deskou i štěrkem pod ní (návrh 3.7).
   */
  footing: {
    ...PLAIN_RULES,
    sectionJoin: { order: 5, resolve: true, through: ['slab'] },
    part: 'footings',
    category: 'footing',
    home: 'storey',
    typePart: 'footingTypes',
    selectionKey: 'footingIds',
    viewHide: 'self',
    snaps: ['endpoint', 'midpoint'],
  },
  /**
   * Podhled (návrh podhledů P1): obrys podle místnosti se počítá, posun ho změní na vlastní (movers-ceiling.ts).
   * V řezu se nespojuje – deska podhledu končí na líci stěny.
   */
  ceiling: {
    ...PLAIN_RULES,
    part: 'ceilings',
    category: 'ceiling',
    home: 'storey',
    typePart: 'ceilingTypes',
    selectionKey: 'ceilingIds',
    viewHide: 'self',
  },
  /** Kaslík na trám: rozměr se počítá z trámů, které obchází, jde za nimi (movers-beam-box.ts). */
  beamBox: {
    ...PLAIN_RULES,
    sectionJoin: { order: 2, resolve: false },
    part: 'beamBoxes',
    category: 'ceiling',
    home: 'storey',
    selectionKey: 'beamBoxIds',
    viewHide: 'self',
  },
  /** Krov (S4b): nastavení generátoru na střeše; kreslí, vybírají a posouvají se jeho trámy, ne on. */
  roofFrame: {
    ...PLAIN_RULES,
    part: 'roofFrames',
    category: null,
    home: 'roof',
    viewHide: 'never',
    movable: false,
    selectable: false,
  },
  /** Vikýř (prvky stavby 15): nastavení generátoru na rovině střechy; kreslí se jeho díly (stěny, střecha). */
  dormer: {
    ...PLAIN_RULES,
    part: 'dormers',
    category: null,
    home: 'roof',
    viewHide: 'never',
    movable: false,
    selectable: false,
  },
} as const satisfies Record<string, CrossRules>;
