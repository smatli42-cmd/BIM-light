// Popisy nástrojů PM4 (navrh-pdf-podklad 6.2): pdf_compare a pdf_overlay (fronta-nalezu-2 PK2-1). Obrysy modelu zavolá Router (element.outline2d),
// porovnání běží v compare-tool.ts.
import type { ToolDescription } from '@bim-light/core';
import { FRAME, REGION, SHEET, STR_LIST } from './tool-schemas.ts';

const COMPARE_PROPS = {
  sheet: SHEET,
  region: REGION,
  elementIds: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'id prvků modelu' },
  view: {
    type: 'string',
    enum: ['plan', 'front', 'back', 'left', 'right'],
    description: 'pohled na model: plan = půdorys, front = zepředu…',
  },
  axes: {
    type: 'string',
    enum: ['world', 'element'],
    description:
      'soustava modelu: world = podlaží (výchozí v půdorysu), element = osy prvního prvku (výchozí v pohledech)',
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
  limit: { type: 'integer', minimum: 1, maximum: 200, description: 'nejvýš tolik missing (30)' },
} as const;

const EXAMPLE = {
  sheet: 'pdf-1a2b3c4d5e',
  region: 'R2',
  elementIds: ['<id skříně>'],
  view: 'front',
  frame: { scale: 25 },
};

export const PM4_TOOLS: readonly ToolDescription[] = [
  {
    name: 'pdf.compare',
    description:
      'Kontrola model × výkres číselně: obrysy dílů prvků (skříň, předmět, pracovní deska – dotaz ' +
      'element.outline2d v pohledu view) proti obrysům oblasti výkresu ve skutečných mm (frame, bez něj měřítko ' +
      'oblasti z kót). pairs = spárované díly (partId, outlineId, maxDev = největší odchylka hran v mm, width ' +
      'a depth / height jako [model, výkres], ok podle tol, u chyby edge = číslo hrany obrysu výkresu, 1 = z bodu ' +
      '1 do 2, a move = posun středu dílu na výkres [x, y] v souřadnicích pohledu); match = vše sedí; missing = ' +
      'obrysy výkresu bez dílu v ploše prvku (nejvýš limit, zbytek missingMore; obrysy mimo prvek jen počet outside), ' +
      'extra = viditelné díly bez obrysu (celé zakryté se nepočítají, zčásti zakrytý díl se porovná jen viditelnou ' +
      'částí – jako ho kreslí výkres, rozdělený na kusy „díl (část k)“ po kusech), obojí se size a at = ' +
      'střed v souřadnicích modelu – přebývající díl posuň na chybějící obrys stejné velikosti; ' +
      'worst = nejhorší pár slovy („bok levý vlevo 40 mm (hrana 3)“). Půdorys je v souřadnicích podlaží (axes ' +
      'world, rámec s frame.at a rotation), pohledy v osách prvku (axes element). align auto (výchozí) posune ' +
      'výkres na model podle největších dílů (shift; lamely nepřehlasují desku), frame = věř rámci. Jména dílů ' +
      'podle dílců, lamel, ohýbaných desek, profilů a dílů šablony. Volej po stavbě; opravuj podle ' +
      'worst a pairs, nejvýš tři kola. verdict: ok | differs | unverified (s reason: žádný pár, chybí díly ' +
      'nebo obrysy, selhal dotaz) – unverified není shoda.',
    inputSchema: {
      type: 'object',
      properties: COMPARE_PROPS,
      required: ['sheet', 'region', 'elementIds', 'view'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [EXAMPLE],
  },
  {
    name: 'pdf.overlay',
    description:
      'Překryv po dílech (kontrola okem vedle pdf_compare): obrázek výřezu oblasti PDF a přes něj obrysy dílů ' +
      'modelu ve stejném měřítku a posunu jako pdf_compare (stejné parametry). Díl má číslo a barvu: zelená ' +
      'sedí, červená odchylka, oranžová bez obrysu výkresu, modrá zakrytý. parts = legenda (n, partId, name, ' +
      'status, maxDev); verdict jako pdf_compare (unverified = nic se neporovnalo, není to shoda). Projdi ' +
      'každý díl v půdorysu i v pohledu / řezu.',
    inputSchema: {
      type: 'object',
      properties: {
        ...COMPARE_PROPS,
        maxPx: { type: 'integer', minimum: 200, maximum: 4000, description: 'delší strana obrázku v px' },
      },
      required: ['sheet', 'region', 'elementIds', 'view'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [EXAMPLE],
  },
];
