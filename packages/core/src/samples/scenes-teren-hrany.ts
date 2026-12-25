// Testovací scéna terénních hran (navrh-teren T2): svah za domem, zídka a obrubník z vymyšleného výkresu geodeta.
import { toJtsk } from '../terrain/index.ts';
import { hillAt, hillHouse } from './scenes-teren.ts';
import type { Sample, SampleContext } from './types.ts';
import { edgesDxf, slopeDrawing, type EdgeDrawingOptions } from './zamereni-hrany.ts';

type Georef = SampleContext['model']['project']['georef'];

/** Vymyšlený výkres s hranami posazený k domu na kopci. */
function drawing(georef: Georef, o?: EdgeDrawingOptions): string {
  const place = ([x, y]: readonly [number, number]) => toJtsk(georef, { x: x * 1000, y: y * 1000 });
  return edgesDxf(
    slopeDrawing((x, y) => hillAt(...place([x, y]))),
    place,
    o,
  );
}

/** Zkušební výkresy s hranami do průvodce: plochý, zrcadlený a prostorový s atributy. */
export function sampleEdgeFiles(georef: Georef): readonly { readonly name: string; readonly text: string }[] {
  return [
    { name: 'zamereni-hrany.dxf', text: drawing(georef) },
    { name: 'zamereni-zrcadlene.dxf', text: drawing(georef, { mirror: true }) },
    { name: 'zamereni-atributy.dxf', text: drawing(georef, { heights: 'attribute' }) },
  ];
}

export const TERRAIN_EDGES: Sample = {
  key: 'teren-hrany',
  title: 'Terénní hrany – svah, zídka a obrubník z výkresu geodeta',
  kind: 'scena',
  date: '2026-12-25',
  description:
    'Vymyšlené zaměření z plochého výkresu DXF: svah za domem s horní hranou a patou, zídka 0,8 m před domem a obrubník ' +
    'ze dvou čar. Vrstevnice se na hranách zlomí a u zídky mizí do čáry. Klik na terén: info box vypíše hrany, pata ' +
    'svahu má konec bez výšky. Zaměření geodeta ⋯ › Načíst znovu a zkušební soubor otevře záložku Hrany s průběhem po délce.',
  build(c) {
    hillHouse(c);
    const [file] = sampleEdgeFiles(c.model.project.georef);
    c.run('terrain.importSurvey', { ...{ text: file?.text, file: file?.name }, fetched: '2026-12-25' });
  },
};
