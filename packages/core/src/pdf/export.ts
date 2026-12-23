// Export výkresů do jednoho souboru PDF: každý výkres je stránka ve skutečné velikosti, vrstvy jsou společné pro
// celý soubor, záložky jdou podle složek. Knihovna pdf-lib drží jen strukturu souboru; obsah stránek, písma
// a vrstvy zapisuje jádro samo (Rozhodl Code v docs/STAV-vykresy.md).
import { PDFContext, PDFHeader, PDFHexString, PDFStreamWriter, PDFString, type PDFRef } from 'pdf-lib';
import type { Model } from '../model/types.ts';
import { composeSheet } from '../sheet/compose.ts';
import { sheetLabel } from '../sheet/export-plan.ts';
import { sourceInfo } from '../sheet/source.ts';
import type { Sheet } from '../sheet/types.ts';
import { exactDrawings } from '../view-3d-drawing/source.ts';
import { palette } from './colors.ts';
import { PdfImages } from './images.ts';
import { PdfLayers } from './layers.ts';
import { sheetNotes, writePage, type PageJob } from './page.ts';
import { writeOutline } from './outline.ts';
import { FileResources } from './resources.ts';
import type { PdfEnv, PdfFileInput, PdfResult } from './types.ts';

const PRODUCER = 'BIM-light';
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Údaje o souboru: jen název projektu a program, nic o autorovi ani počítači. */
function info(ctx: PDFContext, title: string, now: Date): PDFRef {
  return ctx.register(
    ctx.obj({
      Title: PDFHexString.fromText(title),
      Creator: PDFString.of(PRODUCER),
      Producer: PDFString.of(PRODUCER),
      CreationDate: PDFString.fromDate(now),
    }),
  );
}

/** Stránka výkresu; výkres, který nejde složit, se vynechá a ohlásí. */
async function sheetPage(job: PageJob, s: Sheet, parent: PDFRef): Promise<PDFRef | null> {
  const { m, res } = job;
  const label = sheetLabel(m, s);
  try {
    const composed = exactDrawings(() =>
      composeSheet(m, s.id, (d, e) => {
        const name = sourceInfo(m, d.source)?.name ?? 'bez názvu';
        res.notes.add(`Výkres ${label}: kresbu ${name} se nepodařilo spočítat (${reason(e)})`);
      }),
    );
    if (!composed) return null;
    sheetNotes(m, s, composed).forEach((n) => res.notes.add(n));
    return await writePage(job, s, composed, parent);
  } catch (e) {
    res.notes.add(`Výkres ${label} v souboru chybí (${reason(e)})`);
    return null;
  }
}

function catalog(job: PageJob, pages: PDFRef, outline: PDFRef | null, names: readonly string[]): PDFRef {
  const { ctx, res } = job;
  return ctx.register(
    ctx.obj({
      Type: 'Catalog',
      Pages: pages,
      Lang: PDFString.of('cs'),
      // Tisk ve skutečné velikosti: prohlížeč nemá výkres zmenšit na okraje tiskárny.
      ViewerPreferences: { DisplayDocTitle: true, PrintScaling: 'None', PickTrayByPDFSize: true },
      ...(outline && { Outlines: outline, PageMode: 'UseOutlines' }),
      ...(names.length && { OCProperties: res.layerCatalog(names) }),
    }),
  );
}

/** Sestaví soubor PDF z výkresů modelu. */
export async function exportPdf(m: Model, file: PdfFileInput, env: PdfEnv): Promise<PdfResult> {
  const ctx = PDFContext.create();
  ctx.header = PDFHeader.forVersion(1, 7);
  const res = new FileResources(ctx, env.fonts);
  const mono = file.options.colors === 'mono';
  const colors = palette(file.options.colors);
  const layers = new PdfLayers(m);
  const images = new PdfImages(ctx, colors, mono, res.notes, env.images);
  const job: PageJob = { ctx, m, res, layers, images, palette: colors, layered: file.options.layers };
  const root = ctx.nextRef();
  const done: { sheet: Sheet; page: PDFRef }[] = [];
  const sheets = file.sheetIds.map((id) => m.sheets[id]).filter((s): s is Sheet => !!s);
  for (const [i, sheet] of sheets.entries()) {
    await env.progress?.({ done: i, total: sheets.length, label: sheetLabel(m, sheet) });
    const page = await sheetPage(job, sheet, root);
    if (page) done.push({ sheet, page });
  }
  if (!done.length) throw new Error('Žádný z výkresů se nepodařilo exportovat');
  ctx.assign(root, ctx.obj({ Type: 'Pages', Kids: done.map((d) => d.page), Count: done.length }));
  res.finish();
  const names = file.options.layers ? res.orderedLayers(layers.order()) : [];
  ctx.trailerInfo.Root = catalog(job, root, writeOutline(ctx, m, done), names);
  ctx.trailerInfo.Info = info(ctx, file.title, env.now);
  const bytes = await PDFStreamWriter.forContext(ctx, 200).serializeToBuffer();
  return { bytes, pages: done.length, layers: names, notes: [...res.notes] };
}
