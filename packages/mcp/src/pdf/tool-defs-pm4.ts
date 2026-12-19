// Popis nástroje PM4 (navrh-pdf-podklad 6.2): pdf_compare. Obrysy modelu zavolá Router (element.outline2d),
// porovnání běží v compare-tool.ts.
import type { ToolDescription } from '@bim-light/core';
import { FRAME, REGION, SHEET, STR_LIST } from './tool-schemas.ts';

export const PM4_TOOLS: readonly ToolDescription[] = [
  {
    name: 'pdf.compare',
    description:
      'Kontrola model × výkres číselně: obrysy dílů prvků (skříň, předmět, pracovní deska – dotaz ' +
      'element.outline2d v pohledu view) proti obrysům oblasti výkresu ve skutečných mm (frame, bez něj měřítko ' +
      'oblasti z kót). pairs = spárované díly (partId, outlineId, maxDev = největší odchylka hran v mm, width ' +
      'a depth / height jako [model, výkres], ok podle tol, u chyby edge = číslo hrany obrysu výkresu, 1 = z bodu ' +
      '1 do 2, a move = posun středu dílu na výkres [x, y] v souřadnicích pohledu); match = vše sedí; missing = ' +
      'obrysy výkresu bez dílu, extra = viditelné díly bez obrysu (celé zakryté se nepočítají, zčásti zakrytý díl se porovná jen viditelnou částí – jako ho kreslí výkres), obojí se size a at = ' +
      'střed v souřadnicích modelu – přebývající díl posuň na chybějící obrys stejné velikosti; ' +
      'worst = nejhorší pár slovy („bok levý vlevo 40 mm (hrana 3)“). align auto (výchozí) posune výkres na ' +
      'model podle největšího obrysu a mediánu párů (shift), frame = věř rámci. Volej po stavbě; opravuj podle ' +
      'worst a pairs, nejvýš tři kola.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: REGION,
        elementIds: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'id prvků modelu' },
        view: {
          type: 'string',
          enum: ['plan', 'front', 'back', 'left', 'right'],
          description: 'pohled na model: plan = půdorys, front = zepředu… (osy prvního prvku)',
        },
        frame: FRAME,
        outlines: {
          type: 'array',
          items: { type: 'integer', minimum: 1 },
          description: 'jen tyto obrysy oblasti',
        },
        layers: STR_LIST('jen tyto hladiny (výchozí jako pdf_outlines)'),
        hidden: { type: 'boolean', description: 'i skryté díly z čárkovaných čar (jako pdf_outlines)' },
        tol: { type: 'number', exclusiveMinimum: 0, description: 'tolerance páru v mm (3)' },
        align: { type: 'string', enum: ['auto', 'frame'], description: 'auto (výchozí) | frame' },
      },
      required: ['sheet', 'region', 'elementIds', 'view'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      {
        sheet: 'pdf-1a2b3c4d5e',
        region: 'R2',
        elementIds: ['<id skříně>'],
        view: 'front',
        frame: { scale: 25 },
      },
    ],
  },
];
