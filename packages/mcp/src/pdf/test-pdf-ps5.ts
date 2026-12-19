// Vymyšlené PDF pro PS5 (navrh-p2b-sablony 2, 6.3): půdorys 1:10 – deska 1000 × 500 se zaobleným čelem (R 100,
// čelo dole na listu) a vedle v druhém půdorysu stejná deska s otvorem pro kabely 100 × 50. Vše smyšlené.
import { arcOps, poly, rect, titleShapes, type PathOp, type Shape } from './test-pdf.ts';

const BLUE = '#0000ff';

/** Deska 100 × 50 mm papíru (1000 × 500 skutečných) s levým dolním rohem x0, y0; přední rohy R 10. */
function desk(x0: number, y0: number): PathOp[] {
  return [
    ...poly([x0 + 10, y0], [x0 + 90, y0]),
    ...arcOps([x0 + 90, y0 + 10], 10, -90, 0),
    ['l', x0 + 100, y0 + 50],
    ['l', x0, y0 + 50],
    ['l', x0, y0 + 10],
    ...arcOps([x0 + 10, y0 + 10], 10, 180, 270),
    ['h'],
  ];
}

/** List PS5: dva půdorysy 1:10 (deska, deska s otvorem) a razítko. */
export const deskPs5Shapes = (): Shape[] => [
  { layer: 'NABYTEK', color: BLUE, path: desk(40, 150) },
  { layer: 'NABYTEK', color: BLUE, path: [...desk(180, 150), ...rect(225, 180, 10, 5)] },
  { layer: 'POPIS', color: '#000000', text: { str: 'PUDORYS 1:10', at: [40, 210], size: 4 } },
  { layer: 'POPIS', color: '#000000', text: { str: 'DESKA S OTVOREM 1:10', at: [180, 210], size: 4 } },
  ...titleShapes(),
];
