// Předvolby stylů Studie a Projekt (katalog pohledů: tabulka vzorů z arditu). Jsou to jen data.
// Studie: hrubě, světle šedá výplň + černý obrys, 1:100, vlastní skupina kót.
// Projekt: středně, vrstvy s výplní a šrafou materiálu (barvy z materiálu), 1:50, kóty DSP a PPS + PPS.
import type { CategoryGraphics, Detail } from '../types.ts';
import { defaultOpeningDims } from '../../dimension/opening-text.ts';

/** Světle šedá výplň řezu stěny ve Studii (hrubá podrobnost, jedna výplň bez šrafy). */
export const WALL_FILL = '#d9d9d9';

export interface StylePreset {
  readonly key: string;
  readonly name: string;
  readonly detail: Detail;
  readonly defaultScale: number;
  /** Viditelné anotační vrstvy (ostatní anotační skryté); modelové vrstvy jsou všechny viditelné. */
  readonly visibleAnnotations: readonly string[];
  readonly defaultAnnotationKey: string;
  readonly comboKey: string;
  readonly categoryGraphics: CategoryGraphics;
  readonly labels: Readonly<Record<string, boolean>>;
}

export const STYLE_PRESETS: readonly StylePreset[] = [
  {
    key: 'study',
    name: 'Studie',
    detail: 'coarse',
    defaultScale: 100,
    visibleAnnotations: ['drawing-2d', 'dims-study'],
    defaultAnnotationKey: 'dims-study',
    comboKey: 'none',
    categoryGraphics: { wall: { fillColor: WALL_FILL, lineColor: '#000000', hatch: 'none' } },
    labels: {
      roomNumber: true,
      roomName: true,
      roomArea: true,
      elevations: false,
      ...defaultOpeningDims(true),
    },
  },
  {
    key: 'project',
    name: 'Projekt',
    detail: 'medium',
    defaultScale: 50,
    visibleAnnotations: ['drawing-2d', 'dims-dsp', 'dims-pps'],
    defaultAnnotationKey: 'dims-dsp',
    comboKey: 'none',
    categoryGraphics: { wall: { fillColor: null, hatch: 'material' } },
    labels: {
      roomNumber: true,
      roomName: true,
      roomArea: true,
      elevations: true,
      ...defaultOpeningDims(false),
    },
  },
];
