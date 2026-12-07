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
      'Pracuje se jen s tímto souborem; změny se zapíšou až project.save. Neuložené změny předchozího ' +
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
      's overwrite, a jen soubor, který je projekt BIM-light). Otevřená dávka (ai.batch) uložení brání. Soubor jde pak otevřít na webu přes Soubor › Otevřít.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'jiný soubor .bim (Uložit jako)' },
        overwrite: { type: 'boolean', description: 'přepsat existující jiný soubor' },
      },
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{}, { path: 'D:/projekty/dum-schodiste.bim' }],
  },
];
