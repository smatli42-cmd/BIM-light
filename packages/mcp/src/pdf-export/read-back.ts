// Zpětné čtení exportovaného PDF pro testy: co je na stránce a ve kterých vrstvách (celý zásobník, ne jen nejbližší),
// a obraz stránky s vypnutými vrstvami. Čte pdf.js – nezávisle na tom, čím se PDF sestavilo.
import { readFileSync } from 'node:fs';
import { buildSample, createGlobalId, findSample, pdfExportPlan, type Model } from '@bim-light/core';
import type { PdfExportRequest } from '@bim-light/core';
import { exportPdf, type PdfEnv, type PdfResult } from '@bim-light/core/pdf';
import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { openPdf, readLayers, type PdfDoc } from '../pdf/read.ts';

const FONT = new URL('../../../../apps/web/src/assets/fonts/osifont.ttf', import.meta.url);
export const testEnv = (extra: Partial<PdfEnv> = {}): PdfEnv => ({
  fonts: [{ family: '', data: new Uint8Array(readFileSync(FONT)) }],
  now: new Date('2026-12-23T10:00:00Z'),
  ...extra,
});

const must = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('Chybí očekávaná hodnota');
  return v;
};

export const sampleModel = (key: string): Model => buildSample(must(findSample(key)), () => createGlobalId());

/** Export celého plánu do jednoho souboru a jeho otevření. */
export async function exported(
  m: Model,
  request: PdfExportRequest = {},
  env: PdfEnv = testEnv(),
): Promise<{ result: PdfResult; doc: PdfDoc }> {
  const plan = pdfExportPlan(m, request);
  const file = must(plan.files[0]);
  const result = await exportPdf(m, { title: plan.title, sheetIds: file.sheetIds, options: plan }, env);
  return { result, doc: await openPdf(result.bytes) };
}

export interface Shown {
  readonly kind: 'line' | 'fill' | 'text' | 'image';
  readonly layers: readonly string[];
  readonly text?: string;
}

const KIND = new Map<number, Shown['kind']>([
  [OPS.showText, 'text'],
  [OPS.showSpacedText, 'text'],
  [OPS.paintImageXObject, 'image'],
]);

/** Vše nakreslené na stránce s vrstvami, ve kterých to leží (vnější první). */
export async function shownOn(doc: PdfDoc, pageNo: number): Promise<Shown[]> {
  const names = await readLayers(doc);
  const ol = await (await doc.getPage(pageNo)).getOperatorList({ intent: 'display' });
  const open: string[] = [];
  const out: Shown[] = [];
  ol.fnArray.forEach((fn, i) => {
    const args = (ol.argsArray[i] ?? []) as unknown[];
    if (fn === OPS.beginMarkedContentProps) open.push(must(names.get((args[1] as { id: string }).id)).name);
    if (fn === OPS.endMarkedContent) open.pop();
    const layers = [...open];
    if (fn === OPS.constructPath && args[0] !== OPS.endPath)
      out.push({ kind: args[0] === OPS.stroke ? 'line' : 'fill', layers });
    const kind = KIND.get(fn);
    if (!kind) return;
    const glyphs = kind === 'text' ? (args[0] as ({ unicode?: string } | number)[]) : [];
    const text = glyphs.map((g) => (typeof g === 'number' ? '' : (g.unicode ?? ''))).join('');
    out.push(kind === 'text' ? { kind, layers, text } : { kind, layers });
  });
  return out;
}

export async function pageText(doc: PdfDoc, pageNo: number): Promise<string[]> {
  const c = await (await doc.getPage(pageNo)).getTextContent();
  return c.items.map((i) => ('str' in i ? i.str : '')).filter((s) => s.trim());
}

/** Podíl nebílých bodů stránky, když jsou vrstvy `hidden` vypnuté. */
export async function inkWithout(doc: PdfDoc, pageNo: number, hidden: readonly string[]): Promise<number> {
  const page = await doc.getPage(pageNo);
  const config = await doc.getOptionalContentConfig();
  for (const [id, g] of config) if (g.name && hidden.includes(g.name)) config.setVisibility(id, false);
  const viewport = page.getViewport({ scale: 0.6 });
  const [w, h] = [Math.ceil(viewport.width), Math.ceil(viewport.height)];
  const factory = (doc as unknown as { canvasFactory: { create(w: number, h: number): CanvasEntry } })
    .canvasFactory;
  const { canvas, context } = factory.create(w, h);
  await page.render({
    canvas: canvas as never,
    canvasContext: context as never,
    viewport,
    background: '#ffffff',
    optionalContentConfigPromise: Promise.resolve(config),
  }).promise;
  const px = context.getImageData(0, 0, w, h).data;
  let ink = 0;
  for (let i = 0; i < px.length; i += 4)
    if ((px[i] as number) + (px[i + 1] as number) + (px[i + 2] as number) < 740) ink++;
  return ink / (w * h);
}
interface CanvasEntry {
  canvas: unknown;
  context: { getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } };
}
