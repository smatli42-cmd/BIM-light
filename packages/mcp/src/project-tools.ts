// Nástroje souboru projektu (etapa K0). Nejsou v registru jádra – jádro soubory nezná (základy 9, 13); popis
// má stejný tvar jako nástroje z registru (ToolDescription), aby šel do seznamu pro AI stejnou cestou.
import type { ToolDescription } from '@bim-light/core';

export const PROJECT_TOOLS: readonly ToolDescription[] = [
  {
    name: 'project.open',
    description:
      'Otevře projektový soubor BIM-light (.bim, jak ho ukládá web; starší verze projde migracemi) a vrátí ' +
      'souhrn (project.summary). create: true založí nový soubor – prázdný, nebo ze sample = klíč ukázky ' +
      'z aplikace (?ukazka=…, např. schodiste-ai-hala = prázdná hala pro schodiště, dum = ukázkový dům). ' +
      'Pracuje se jen s tímto souborem; změny se zapíšou až project.save. Když je program připojený ' +
      '(app.list › apps), pracuj v programu (app.use); soubor otevírej jen na výslovný pokyn uživatele – ' +
      'výsledek pak nese liveWarning. Neuložené změny předchozího ' +
      'souboru otevření odmítne (uložit, nebo discard: true); otevřená dávka ho odmítne vždy.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'úplná cesta k souboru .bim' },
        create: { type: 'boolean', description: 'založit nový soubor (nesmí existovat)' },
        sample: { type: 'string', description: 'klíč ukázky pro nový soubor (jen s create)' },
        discard: { type: 'boolean', description: 'zahodit neuložené změny dosud otevřeného souboru' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { path: 'D:/projekty/dum.bim' },
      { path: 'D:/projekty/zkouska.bim', create: true, sample: 'schodiste-ai-hala' },
    ],
  },
  {
    name: 'project.save',
    description:
      'Uloží projekt do otevřeného souboru (nebo do path = Uložit jako; existující cizí soubor jen ' +
      's overwrite, a jen soubor, který je projekt BIM-light). Otevřená dávka (ai.batch) uložení brání. ' +
      'changed-on-disk = soubor od otevření změnil někdo jiný (program, jiné okno): zeptej se uživatele. ' +
      'Připojený program s týmž projektem soubor sám načte (výsledek program › reloaded; neuložené změny v něm ' +
      '= dotaz uživatele, odmítnutí = program › refused); jinak ho uživatel otevře Soubor › Otevřít.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'jiný soubor .bim (Uložit jako)' },
        overwrite: {
          type: 'boolean',
          description:
            'přepsat existující jiný soubor, otevřený soubor, který mezitím uložil někdo jiný, nebo soubor staršího ' +
            'formátu (převede se; původní zůstane vedle)',
        },
      },
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{}, { path: 'D:/projekty/dum-schodiste.bim' }],
  },
];

/** V úvodní odpovědi souboru (fronta PK3-4): bez programu 3D obraz není. */
export const NO_3D_HINT =
  'Snímek 3D okna vyžaduje připojený program (app_list → app_use, app_view, app_capture); v souboru nakreslí ' +
  'drawing_render čárový 3D pohled (viewId z view3d.list), půdorysy a řezy.';
