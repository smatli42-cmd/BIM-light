// Recept výkresů V3 – razítko (návrh výkresových listů 3.6): vymyšlené logo kanceláře, výkres studie s Razítkem
// CZ – studie a vlastní „Razítko kanceláře“ (duplikát Razítka CZ s polem a čárou navíc) na výkrese atypů.
// Jen příkazy z registru, jako by je zadala AI. Logo je vymyšlené (domek + „AV“), repo je veřejné.
import type { SampleContext } from './types.ts';

/** Vymyšlené logo „Ateliér Vzor“ (SVG, domek a písmena AV). */
export const SAMPLE_LOGO =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjAgNjAiPjxwYXRoIGQ9Ik02IDMwIEwzMCA4IEw1NCAzMCBWNTQgSDYgWiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMWY0ZTc5IiBzdHJva2Utd2lkdGg9IjUiLz48cmVjdCB4PSIyMiIgeT0iMzYiIHdpZHRoPSIxNiIgaGVpZ2h0PSIxOCIgZmlsbD0iIzFmNGU3OSIvPjx0ZXh0IHg9IjYyIiB5PSI0MiIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjI2IiBmb250LXdlaWdodD0iYm9sZCIgZmlsbD0iIzFmNGU3OSI+QVY8L3RleHQ+PC9zdmc+';

export function titleBlocksRecipe(c: SampleContext, studyFolderId: string, atypSheetId: string | undefined) {
  c.run('project.setInfo', { values: { officeLogo: SAMPLE_LOGO } });
  // Studie: výkres se studijním razítkem (úzký pruh dole).
  const [study] = c.run('sheet.place', {
    folderId: studyFolderId,
    source: { kind: 'storey', id: c.storeyId },
  });
  c.run('sheet.update', {
    sheetId: study,
    titleBlockId: 'cz-studie',
    name: 'Studie – půdorys',
    format: { key: 'A3', landscape: true },
  });
  // Vlastní razítko kanceláře z Razítka CZ: navíc řádek s polem „Datum tisku“ = pevný text + pole měřítka.
  if (!atypSheetId) return;
  const [blockId] = c.run('titleBlock.duplicate', {
    sourceId: 'cz',
    name: 'Razítko kanceláře',
    sheetId: atypSheetId,
  });
  c.run('titleBlock.update', { titleBlockId: blockId, height: 68 });
  c.run('draft.create', {
    titleBlockId: blockId,
    shape: { kind: 'line', a: { x: 0, y: 61 }, b: { x: 180, y: 61 } },
    pen: 2,
  });
  c.run('titleBlock.addField', {
    titleBlockId: blockId,
    field: 'Kancelář',
    at: { x: 1.5, y: 64.5 },
    prefix: 'Zpracoval: ',
  });
  c.run('draft.create', {
    titleBlockId: blockId,
    shape: { kind: 'text', at: { x: 120, y: 64.5 }, text: 'Měřítko {Měřítko}, formát {Formát}' },
  });
}
