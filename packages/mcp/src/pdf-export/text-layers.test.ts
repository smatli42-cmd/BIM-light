// Export do PDF čtený zpět (akceptační list export PDF 4–5): texty s diakritikou, písmo jen s použitými znaky
// a vrstvy PDF podle vrstev programu.
import {
  createCoreRegistry,
  createGlobalId,
  Editor,
  orderedSheets,
  sheetLabel,
  type Model,
} from '@bim-light/core';
import { decodePDFRawStream, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { readLayers, type PdfDoc } from '../pdf/read.ts';
import { exported, inkWithout, pageText, sampleModel, shownOn, testEnv, type Shown } from './read-back.ts';

const T = 'export PDF';
const FILLS = 'Šrafy a výplně';
const WALLS = 'Stěny a sloupy';
let m: Model;
let doc: PdfDoc;
let bytes: Uint8Array;
let layers: readonly string[];
let plan: Shown[];

const pageOf = (name: string) => orderedSheets(m).findIndex((s) => sheetLabel(m, s).includes(name)) + 1;

/** Vložené soubory písem v PDF. */
async function fontFiles(data: Uint8Array): Promise<PDFRawStream[]> {
  const pdf = await PDFDocument.load(data);
  return pdf.context
    .enumerateIndirectObjects()
    .flatMap(([, o]) => (o instanceof PDFDict ? [o.get(PDFName.of('FontFile2'))] : []))
    .flatMap((ref) => (ref ? [pdf.context.lookup(ref) as PDFRawStream] : []));
}

/** Tabulky souboru písma podle jména. */
function tables(data: Uint8Array): (tag: string) => DataView {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return (tag) => {
    for (let at = 12; at < 12 + v.getUint16(4) * 16; at += 16)
      if (String.fromCharCode(...data.subarray(at, at + 4)) === tag)
        return new DataView(data.buffer, data.byteOffset + v.getUint32(at + 8), v.getUint32(at + 12));
    throw new Error(`Chybí tabulka ${tag}`);
  };
}

beforeAll(async () => {
  m = sampleModel('vykresy');
  const e = await exported(m);
  doc = e.doc;
  bytes = e.result.bytes;
  layers = e.result.layers;
  plan = await shownOn(doc, pageOf('Půdorys 1.NP'));
});

describe(`${T} 4: texty`, () => {
  it('texty jsou texty s českou diakritikou, každý jen jednou', async () => {
    const texts = await pageText(doc, pageOf('Půdorys 1.NP'));
    expect(texts.filter((t) => t === 'Rozměry ověřit na stavbě.')).toHaveLength(1);
    expect(texts.some((t) => t.includes('PŮDORYS 1.NP'))).toBe(true);
    expect(texts.join(' ')).not.toContain('\u0000');
  });

  it('znak, který písmo nemá, se složí a zkopíruje jako původní', async () => {
    const [id, sheet] = [orderedSheets(m)[0]!.id, orderedSheets(m)[0]!];
    const named = { ...m, sheets: { ...m.sheets, [id]: { ...sheet, name: 'Schéma „A“ … ①' } } } as Model;
    const { doc: d, result } = await exported(named, { sheetIds: [id] });
    expect(await pageText(d, 1)).toContain('Schéma „A“ … ①');
    expect(result.notes.filter((n) => n.includes('otazník'))).toEqual([]);
  });

  it('složený znak má levý okraj podle svého obrysu, jinak by ho prohlížeč posunul', async () => {
    const [first] = orderedSheets(m);
    const named = { ...m, sheets: { ...m.sheets, [first!.id]: { ...first!, name: '„A“ …' } } } as Model;
    const { result } = await exported(named, { sheetIds: [first!.id] });
    const file = decodePDFRawStream((await fontFiles(result.bytes))[0]!).decode();
    const t = tables(file);
    const [glyphs, source] = [t('maxp').getUint16(4), tables(testEnv().fonts[0]!.data)('maxp').getUint16(4)];
    expect(glyphs - source).toBeGreaterThanOrEqual(3);
    for (let g = source; g < glyphs; g++) {
      const at = t('loca').getUint32(g * 4);
      if (at === t('loca').getUint32(g * 4 + 4)) continue;
      expect(t('hmtx').getInt16(g * 4 + 2)).toBe(t('glyf').getInt16(at + 2));
    }
  });

  it('písmo je vložené jen v použitých znacích', async () => {
    const files = await fontFiles(bytes);
    expect(files).toHaveLength(1);
    expect(files[0]!.contents.length).toBeLessThan(30_000);
  });
});

describe(`${T} 5: vrstvy`, () => {
  it('seznam je společný, bez zdvojených názvů, jen použité vrstvy a všechny zapnuté', async () => {
    const inFile = [...(await readLayers(doc)).values()];
    expect(inFile.map((l) => l.name).sort()).toEqual([...layers].sort());
    expect(new Set(layers).size).toBe(layers.length);
    expect(inFile.every((l) => l.visible)).toBe(true);
    const used = new Set<string>();
    for (let i = 1; i <= doc.numPages; i++)
      (await shownOn(doc, i)).forEach((s) => s.layers.forEach((l) => used.add(l)));
    expect([...used].sort()).toEqual([...layers].sort());
    expect(layers).not.toContain('Elektro');
    expect(layers).not.toContain('Střechy');
  });

  it('nic neleží mimo vrstvy a nic v nouzové vrstvě Ostatní', async () => {
    for (let i = 1; i <= doc.numPages; i++)
      expect((await shownOn(doc, i)).filter((s) => !s.layers.length)).toEqual([]);
    expect(layers).not.toContain('Ostatní');
  });

  it('výplň stěny patří ke stěnám i k šrafám, čáry jen ke stěnám, texty podle druhu', () => {
    const at = (text: string) => plan.find((s) => s.text === text)?.layers;
    expect(plan.some((s) => s.kind === 'fill' && s.layers.join() === [FILLS, WALLS].join())).toBe(true);
    expect(plan.some((s) => s.kind === 'line' && s.layers.join() === WALLS)).toBe(true);
    expect(at('1.01')).toEqual(['Místnosti']);
    expect(at('Rozměry ověřit na stavbě.')).toEqual(['Texty']);
    expect(at('Zpracovatel')).toEqual(['Rámeček a razítko']);
    expect(at('Tloušťka [mm]')).toEqual(['Výkazy']);
  });

  it('vypnutí stěn schová i jejich výplně, vypnutí všech vrstev nechá prázdný list', async () => {
    const n = pageOf('Půdorys 1.NP');
    const all = await inkWithout(doc, n, []);
    const noWalls = await inkWithout(doc, n, [WALLS]);
    const noFills = await inkWithout(doc, n, [FILLS]);
    expect(noWalls).toBeLessThan(noFills);
    expect(noFills).toBeLessThan(all);
    expect(await inkWithout(doc, n, layers)).toBe(0);
  });

  it('vrstva skrytá v pohledu v PDF není', async () => {
    const rooms = Object.values(m.display.layers).find((l) => l.key === 'rooms')!;
    const sheet = orderedSheets(m)[pageOf('Půdorys 1.NP') - 1]!;
    const view = sheet.drawings.find((d) => d.source.kind === 'view')!.source.id;
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: createGlobalId });
    editor.execute('view.setLayerState', { viewId: view, layerId: rooms.id, mode: 'hidden' });
    const { result } = await exported(editor.model, { sheetIds: [sheet.id] });
    expect(result.layers).not.toContain('Místnosti');
    expect(result.layers).toContain(WALLS);
  });

  it('bez vrstev soubor žádné nemá a kresba je stejná', async () => {
    const { doc: flat, result } = await exported(m, { layers: false });
    expect(result.layers).toEqual([]);
    expect((await readLayers(flat)).size).toBe(0);
    const n = pageOf('Půdorys 1.NP');
    expect(await inkWithout(flat, n, [])).toBe(await inkWithout(doc, n, []));
  });
});
