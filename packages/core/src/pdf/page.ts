// Jedna stránka PDF = jeden výkres ve skutečné velikosti papíru: kresby pohledů oříznuté svým rámečkem, nad nimi
// rámeček, razítko a titulky, nakonec obrázky (stejné pořadí jako okno výkresu).
import { imageKey } from '../drawing/image-frame.ts';
import type { PDFContext, PDFRef } from 'pdf-lib';
import type { Model } from '../model/types.ts';
import { siteNumbers } from '../site-plan/draw.ts';
import { sheetLabel } from '../sheet/export-plan.ts';
import type { ComposedSheet, PlacedDrawing } from '../sheet/compose.ts';
import { sourceInfo } from '../sheet/source.ts';
import type { Sheet } from '../sheet/types.ts';
import type { PdfPalette } from './colors.ts';
import { Content } from './content.ts';
import type { PdfImages } from './images.ts';
import { PDF_LAYER, type PdfLayers } from './layers.ts';
import { paintDrawing, type PaintTarget } from './paint.ts';
import { PageResources, type FileResources } from './resources.ts';
import { PdfText } from './text.ts';

export const PT_PER_MM = 72 / 25.4;
/** Největší strana stránky v jednotkách PDF; delší list zvětší jednotku (UserUnit). */
const MAX_UNITS = 14400;
/** Přesah ořezu kresby: čára na hraně rámečku se neořízne na polovinu (na obrazovce 1 pixel). */
const CLIP_PAD = 0.3;

export interface PageJob {
  readonly ctx: PDFContext;
  readonly m: Model;
  readonly res: FileResources;
  readonly layers: PdfLayers;
  readonly images: PdfImages;
  readonly palette: PdfPalette;
  readonly layered: boolean;
}

type Common = Pick<PaintTarget, 'out' | 'text' | 'palette' | 'pens' | 'image'>;

function placed(job: PageJob, common: Common, height: number, d: PlacedDrawing): number {
  if (!d.content) return 0;
  const { at, anchor, source } = d.drawing;
  const r = d.rect;
  const clip = {
    x0: r.x - CLIP_PAD,
    y0: height - r.y - r.h - CLIP_PAD,
    x1: r.x + r.w + CLIP_PAD,
    y1: height - r.y + CLIP_PAD,
  };
  const { out } = common;
  out.save();
  out.rect(clip.x0, clip.y0, clip.x1 - clip.x0, clip.y1 - clip.y0);
  out.raw('W n');
  const failed = paintDrawing(
    {
      ...common,
      at: (p) => ({ x: at.x + (p.x - anchor.x) / d.scale, y: height - at.y - (p.y - anchor.y) / d.scale }),
      scale: d.scale,
      clip,
      layersOf: (p) => job.layers.of(p, source.kind),
    },
    d.content,
  );
  out.layers([]);
  out.restore();
  return failed;
}

/** Kresba výkresu s názvem pohledu, pro hlášení. */
const whereIs = (m: Model, s: Sheet, d: PlacedDrawing) =>
  `Výkres ${sheetLabel(m, s)}, kresba ${sourceInfo(m, d.drawing.source)?.name ?? d.index}`;

const missingParts = (where: string, n: number) =>
  `${where}: v PDF chybí části s neplatnými souřadnicemi (${n})`;

/** Společné pro celou stránku; obrázky kreseb se načtou předem. */
async function commonOf(
  job: PageJob,
  sheet: ComposedSheet,
  out: Content,
  page: PageResources,
): Promise<Common> {
  const all = sheet.drawings.flatMap((d) => d.content?.primitives ?? []);
  await job.images.prepare(all.flatMap((p) => (p.kind === 'image' ? [imageKey(p)] : [])));
  return {
    out,
    text: new PdfText(job.res),
    palette: job.palette,
    pens: job.m.display.penTable,
    image: (src, r, opacity) => job.images.stretch(out, page, src, r, opacity),
  };
}

/** Zapíše stránku výkresu; vrátí odkaz na ni. */
export async function writePage(
  job: PageJob,
  s: Sheet,
  sheet: ComposedSheet,
  parent: PDFRef,
): Promise<PDFRef> {
  const { ctx, res } = job;
  const { width, height } = sheet.size;
  res.page = new PageResources();
  const out = new Content(res, job.layered);
  const common = await commonOf(job, sheet, out, res.page);
  const unit = Math.max(1, (Math.max(width, height) * PT_PER_MM) / MAX_UNITS);
  const k = PT_PER_MM / unit;
  out.raw(`${k.toFixed(8)} 0 0 ${(-k).toFixed(8)} 0 ${(height * k).toFixed(4)} cm`);
  out.raw('4 M 0 J');
  for (const d of sheet.drawings) {
    const failed = placed(job, common, height, d);
    if (failed) res.notes.add(missingParts(whereIs(job.m, s, d), failed));
  }
  const failed = paintDrawing(
    {
      ...common,
      at: (p) => ({ x: p.x, y: height - p.y }),
      scale: 1,
      clip: { x0: 0, y0: 0, x1: width, y1: height },
      layersOf: (p) => job.layers.of(p, 'paper'),
    },
    sheet.paper,
  );
  if (failed) res.notes.add(missingParts(`Výkres ${sheetLabel(job.m, s)}`, failed));
  out.layers([PDF_LAYER.frame]);
  for (const i of sheet.images) await job.images.paint(out, res.page, i, height);
  out.layers([]);
  return ctx.register(
    ctx.obj({
      Type: 'Page',
      Parent: parent,
      MediaBox: [0, 0, width * k, height * k].map((v) => Math.round(v * 10000) / 10000),
      ...(unit > 1 && { UserUnit: unit }),
      Resources: res.page.dict(),
      Contents: ctx.register(ctx.flateStream(out.toString())),
    }),
  );
}

/** Čísla parcel, která se v situaci nevešla (navrh-situace 6.5): na papíře by chybějící číslo nikdo nepoznal. */
function droppedNumbers(m: Model, d: ComposedSheet['drawings'][number]): string[] {
  const v = d.drawing.source.kind === 'view' ? m.views[d.drawing.source.id] : undefined;
  if (v?.kind !== 'site') return [];
  const ids = new Set(siteNumbers(m, v).dropped);
  const names = (m.site?.parcels ?? []).filter((p) => ids.has(p.id)).map((p) => p.number);
  return names.length ? [`nevešla se čísla parcel ${names.join(', ')}`] : [];
}

/** Co na výkrese chybí nebo se nepovedlo, se jménem výkresu a kresby. */
export function sheetNotes(m: Model, s: Sheet, sheet: ComposedSheet): string[] {
  return sheet.drawings.flatMap((d) => {
    const where = whereIs(m, s, d);
    if (!d.content) return d.failed ? [] : [`${where}: pohled v projektu chybí`];
    const n = d.content.skipped?.length ?? 0;
    const out = droppedNumbers(m, d).map((t) => `${where}: ${t}`);
    return n
      ? [`${where}: ${n} ${n === 1 ? 'prvek' : n < 5 ? 'prvky' : 'prvků'} nešlo nakreslit`, ...out]
      : out;
  });
}
