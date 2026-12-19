// Popisy nástrojů PM3 (navrh-pdf-podklad 5): pdf_outlines a pdf_facts. Běh v outlines-tool.ts a facts-tool.ts.
import type { ToolDescription } from '@bim-light/core';
import { FRAME, POINT, REGION, SHEET, STR_LIST } from './tool-schemas.ts';

export const PM3_TOOLS: readonly ToolDescription[] = [
  {
    name: 'pdf.outlines',
    description:
      'Uzavřené obrysy oblasti listu složené z čar kresby (i přes T-styky a dvojité čáry; bez kót, popisů, šraf, ' +
      'os, elektra, razítka a čárkovaných čar – layers to přepíše; má-li oblast hladinu nábytku, jen z ní, ' +
      'layers v odpovědi = used / others). hidden: true přidá obrysy z čárkovaných čar (skryté díly, např. ' +
      'skříňky pod deskou) za ostatní s příznakem hidden. outer: true = jen vnější obálka každé souvislé skupiny ' +
      'čar (deska se zuby lamel a přiraženou židlí jako jeden obrys, skupina uvnitř je otvor). Obrysy jsou číslované 1…n od největšího ' +
      '(total = počet); obrys = points, bulges (vyboulení úseku, 0 = úsečka), arcs (střed c, poloměr r, ' +
      'úhel sweep), holes (otvory), src = id položek pro pdf_render highlight. at = obrys pod bodem (mm papíru), ' +
      'id = jeden obrys, frame = ve skutečných mm. Obrys rovnou předej příkazu odkazem ' +
      '{"$sheet": {sheet, region, outline | at, frame?, outer?}} místo opisování bodů (např. cabinet.setBoardOutline ' +
      'contour) – příkaz vrátí resolved; frame bez origin = počátek v levém dolním rohu obrysu.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: REGION,
        at: { ...POINT, description: 'bod v mm papíru – vrátí nejmenší obrys, ve kterém leží' },
        id: { type: 'integer', minimum: 1, description: 'číslo obrysu v oblasti' },
        layers: STR_LIST('jen tyto hladiny (výchozí hladina nábytku, jinak hladiny kresby)'),
        hidden: { type: 'boolean', description: 'přidat skryté díly z čárkovaných čar (false)' },
        outer: { type: 'boolean', description: 'jen vnější obálky souvislých skupin čar (false)' },
        frame: FRAME,
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'nejvýš obrysů (50)' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1', limit: 5 },
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1', at: { x: 100, y: 230 }, frame: { scale: 25 } },
    ],
  },
  {
    name: 'pdf.facts',
    description:
      'Změřená fakta oblastí listu (skutečné mm podle měřítka oblasti; bez měřítka mm papíru, scale: null): ' +
      'parallels = dvojice rovnoběžek do 100 mm podle vzdálenosti (tloušťka desky, boku – distance, count, ' +
      'length), rows = řady shodných obrysů (lamely: count, pitch = rozteč, size, axis, ids z pdf_outlines), ' +
      'lineRows = řady rovnoběžných čar stejné délky (lamely kreslené jen čarami: lines, pitch, steps = ' +
      '[rozteč] nebo [lamela, mezera] při střídání, length, axis, ids položek listu), ' +
      'u legendy rows = řádky textů zleva doprava. links = vazby oblastí: pohled / řez ↔ půdorys podle shodné ' +
      'šířky kresby (axis x / y, aligned = nad sebou) a řez ↔ značka řezu v jiné oblasti. Jsou to nálezy, ne ' +
      'výklad – co je deska a co lamela, rozhodni sám a nejasné ukaž uživateli.',
    inputSchema: {
      type: 'object',
      properties: { sheet: SHEET, region: REGION },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ sheet: 'pdf-1a2b3c4d5e' }, { sheet: 'pdf-1a2b3c4d5e', region: 'R2' }],
  },
];
