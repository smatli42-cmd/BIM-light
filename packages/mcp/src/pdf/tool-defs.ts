// Popisy nástrojů čtení výkresu PDF (navrh-pdf-podklad 5): jméno, popis pro AI, schéma vstupu a příklady.
// Běh nástrojů je v tools.ts.
import type { JsonSchema, ToolDescription } from '@bim-light/core';

const RECT: JsonSchema = {
  type: 'object',
  description: 'obdélník v mm papíru, y nahoru, počátek vlevo dole',
  properties: {
    x0: { type: 'number' },
    y0: { type: 'number' },
    x1: { type: 'number' },
    y1: { type: 'number' },
  },
  required: ['x0', 'y0', 'x1', 'y1'],
  additionalProperties: false,
};
const SHEET: JsonSchema = { type: 'string', description: 'id listu z pdf_open' };
const POINT: JsonSchema = {
  type: 'object',
  properties: { x: { type: 'number' }, y: { type: 'number' } },
  required: ['x', 'y'],
  additionalProperties: false,
};
const FRAME: JsonSchema = {
  type: 'object',
  description:
    'rámec pohledu: odpověď ve skutečných mm – bod = otočit((papír − origin) · scale, rotation) + at; ' +
    'scale 25 = 1:25, origin bod na papíře (mm), rotation stupně proti hodinám, at kam padne počátek',
  properties: { scale: { type: 'number' }, origin: POINT, rotation: { type: 'number' }, at: POINT },
  required: ['scale'],
  additionalProperties: false,
};
const REGION: JsonSchema = { type: 'string', description: 'oblast z pdf_open (R1…)' };
const STR_LIST = (d: string): JsonSchema => ({ type: 'array', items: { type: 'string' }, description: d });

export const PDF_TOOLS: readonly ToolDescription[] = [
  {
    name: 'pdf.open',
    description:
      'Otevře stránku výkresu PDF a vrátí, co na ní je: id listu, hladiny (jméno, role, počty, barvy; PDF bez ' +
      'hladin = hladiny „barva #rrggbb“), barvy, oblasti R1… (půdorys, pohled, řez, razítko – obdélník a nadpis), ' +
      'texty razítka, počty druhů a zprávu čištění (duplicity, spojené čáry, oblouky a kružnice složené z křivek, ' +
      'rozsekané čárkované čáry). Souřadnice jsou mm papíru (y nahoru). Oblast nese scale = měřítko ověřené ' +
      'kótami („1:25 z kót · 12 souhlasí“), podrobně pdf_dims. Stav rovnou a tabulku „co jsem přečetl“ ukaž ' +
      's výsledkem; ptej se jen na nejasné (kóta nesouhlasí, chybí pohled, nečitelný text). Stejný soubor = ' +
      'stejné id, změněný soubor = nové. warnings: PDF bez vektorů (sken) – zbývá pdf_render.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'úplná cesta k souboru .pdf' },
        page: { type: 'integer', minimum: 1, description: 'stránka (výchozí 1)' },
        clean: {
          type: 'object',
          description: 'vypnutí kroků čištění (výchozí vše zapnuté); tol = tolerance v mm (0,05)',
          properties: {
            tol: { type: 'number' },
            duplicates: { type: 'boolean' },
            merge: { type: 'boolean' },
            arcs: { type: 'boolean' },
            dashes: { type: 'boolean' },
            join: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
      required: ['path'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { path: 'D:/podklady/pult.pdf' },
      { path: 'D:/podklady/pult.pdf', page: 2, clean: { join: false } },
    ],
  },
  {
    name: 'pdf.query',
    description:
      'Vybere položky listu (čára, oblouk, kružnice, lomená čára s oblouky, křivka, výplň, text) podle oblasti, ' +
      'hladin, barev, druhů a obdélníku; filtry se sčítají (a zároveň). Položka nese id, hladinu, barvu, tloušťku ' +
      'v mm, čárkování a tvar v mm papíru (lomená: points, bulges a arcs = střed a poloměr oblouků). Odpověď je ' +
      'stránkovaná: cursor z výsledku pošli znovu pro další stránku (total = počet všech). frame = rámec pohledu ' +
      '(měřítko z pdf_dims, počátek, natočení): tvary přijdou ve skutečných mm, filtry zůstávají v mm papíru.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: REGION,
        layers: STR_LIST('jména hladin'),
        colors: STR_LIST('barvy #rrggbb'),
        kinds: STR_LIST('druhy: line, arc, circle, polyline, curve, fill, text'),
        bbox: RECT,
        frame: FRAME,
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'nejvýš položek na stránku (200)' },
        cursor: { type: 'string', description: 'pokračování z minulé odpovědi' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1', layers: ['NABYTEK'] },
      { sheet: 'pdf-1a2b3c4d5e', colors: ['#0000ff'], kinds: ['polyline', 'arc'], cursor: '200' },
      {
        sheet: 'pdf-1a2b3c4d5e',
        region: 'R1',
        layers: ['NABYTEK'],
        frame: { scale: 25, origin: { x: 40, y: 180 } },
      },
    ],
  },
  {
    name: 'pdf.dims',
    description:
      'Kóty a měřítko oblastí listu: číslo kóty, kótovací čára a vzdálenost jejích značek (čárka, šipka, ' +
      'vynášecí čára) – ne délka čáry. scale + source (kóty / text / rámec) + summary („1:25 z kót · 12 souhlasí, ' +
      '1 nesouhlasí (D7 o 50 mm)“); candidates = měřítka s důkazy (kolik kót souhlasí, text 1:xx v oblasti nebo ' +
      'na listu) – vyber jedno. dims: D1… shora dolů s value, measured (mm papíru), real a diff (mm), ok = souhlas ' +
      's tolerancí 1 % nebo 5 mm, edge = přilehlá hrana kresby, flags (outside = text mimo značky, shifted = ' +
      'text posunutý k sousednímu úseku, noMarks = značky nenalezené). questions = nesouhlasící kóty – na ty se ' +
      'zeptej uživatele. Bez region všechny oblasti s pohledem; frame = ověřit zvoleným měřítkem, at v jeho mm.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: REGION,
        frame: FRAME,
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'nejvýš kót na oblast (200)' },
        cursor: { type: 'string', description: 'pokračování z minulé odpovědi (jen s region)' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { sheet: 'pdf-1a2b3c4d5e' },
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1', frame: { scale: 25, origin: { x: 40, y: 180 } } },
    ],
  },
  {
    name: 'pdf.render',
    description:
      'Obrázek části listu (PNG, delší strana nejvýš maxPx = 1600): oblast (region) nebo obdélník (bbox), bez nich ' +
      'celá stránka. highlight = id položek z pdf_query, zvýrazní je červeným rámečkem. Pro kontrolu, co čteš, ' +
      'a pro PDF bez vektorů. pxPerMm převede pixely obrázku na mm papíru.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: REGION,
        bbox: RECT,
        highlight: { type: 'array', items: { type: 'integer' }, description: 'id položek ke zvýraznění' },
        maxPx: { type: 'integer', minimum: 200, maximum: 4000, description: 'delší strana obrázku v px' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1' },
      { sheet: 'pdf-1a2b3c4d5e', bbox: { x0: 30, y0: 170, x1: 160, y1: 260 }, highlight: [12, 14] },
    ],
  },
];

export const PDF_TOOL_NAMES: ReadonlySet<string> = new Set(PDF_TOOLS.map((t) => t.name));
