// Řádky tabulky základu 7 – anotace (základ 28): kóty, výškové kóty, značky, 2D kresba a značka řezu
// v půdorysu; kóty a popisy v okně řezu. Viditelnost a zámek řídí skupina anotací záznamu.
// Sloupce popisuje kind-types.ts.
import { PLAIN_RULES, type CrossRules } from './kind-types.ts';

const ANNOTATION = { ...PLAIN_RULES, annotation: true } as const;

export const ANNOTATION_KINDS = {
  dimension: {
    ...ANNOTATION,
    part: 'dimensions',
    category: 'dimension',
    home: 'storey',
    selectionKey: 'dimensionIds',
    groupMember: 'dimension',
    viewHide: 'stay',
    offsettable: true,
  },
  /** Výšková kóta v půdorysu: bod na podlaží, hodnotu čte z desky pod sebou nebo z úrovně podlaží. */
  planLevelDim: {
    ...ANNOTATION,
    part: 'planLevelDims',
    category: 'dimension',
    home: 'storey',
    selectionKey: 'planLevelDimIds',
    groupMember: 'levelDim',
    viewHide: 'stay',
  },
  /** Značka typu stěny (Z8): jde se stěnou (poloha je vázaná na stěnu), maže se příkazem. */
  tag: {
    ...ANNOTATION,
    part: 'wallTags',
    category: 'label',
    home: 'storey',
    viewHide: 'host',
    movable: false,
    selectable: false,
  },
  /** 2D kresba (základ 22): čáry a šrafy; patří podlaží nebo řezu. */
  draft: {
    ...ANNOTATION,
    part: 'drafts',
    category: 'drawing-2d',
    home: 'owner',
    selectionKey: 'draftIds',
    viewHide: 'stay',
    snaps: ['endpoint', 'intersection', 'midpoint', 'center', 'quadrant', 'face'],
  },
  /** Značka 2D (návrh Značky 2D, Z1): kus bloku účelu Značka; patří podlaží, řezu nebo listu, nevykazuje se. */
  symbol: {
    ...ANNOTATION,
    part: 'symbols',
    category: 'symbol',
    home: 'owner',
    selectionKey: 'symbolIds',
    viewHide: 'stay',
  },
  /** Řez / pohled (rozhodnutí 19): v půdorysu je to značka řezu; posouvá se, nekopíruje. */
  section: {
    ...ANNOTATION,
    part: 'sections',
    category: 'symbol',
    home: 'building',
    selectionKey: 'sectionIds',
    viewHide: 'stay',
  },
  /** Výšková kóta v řezu (ČSN 01 3420). */
  levelDim: {
    ...ANNOTATION,
    part: 'levelDims',
    category: 'dimension',
    home: 'section',
    groupMember: 'levelDim',
    viewHide: 'never',
  },
  /** Délková kóta v řezu. */
  sectionDim: {
    ...ANNOTATION,
    part: 'sectionDims',
    category: 'dimension',
    home: 'section',
    groupMember: 'levelDim',
    viewHide: 'never',
  },
  /** Popis skladby v řezu. */
  compositionTag: {
    ...ANNOTATION,
    part: 'compositionTags',
    category: 'label',
    home: 'section',
    groupMember: 'levelDim',
    viewHide: 'never',
  },
} as const satisfies Record<string, CrossRules>;
