// Obrázek výřezu PDF (navrh-pdf-podklad 5, pdf_render): stránku vykreslí pdf.js přes @napi-rs/canvas (plátno
// bez prohlížeče) jen v obdélníku oblasti, delší strana nejvýš maxPx. Zvýraznění = červený obdélník kolem
// vybraných položek, ať AI vidí, co čte. Jde i u PDF bez vektorů (sken).
import type { RefRect, Vec2 } from '@bim-light/core';
import type { PdfDoc } from './read.ts';

const MM = 25.4 / 72;
export const RENDER_MAX_PX = 1600;

interface Canvas2D {
  strokeStyle: string;
  fillStyle: string;
  lineWidth: number;
  font: string;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
  fillText(t: string, x: number, y: number): void;
}
interface CanvasEntry {
  canvas: { toBuffer(mime: 'image/png'): Uint8Array };
  context: Canvas2D;
}
interface Factory {
  create(w: number, h: number): CanvasEntry;
  destroy(e: CanvasEntry): void;
}

export interface RenderInput {
  page: number;
  /** Výřez v mm papíru (y nahoru); bez výřezu celá stránka. */
  rect?: RefRect;
  highlight?: readonly RefRect[];
  /** Překryv (pdf_overlay): úsečky v mm papíru s barvou a číslem dílu u bodu at. */
  overlay?: readonly OverlayShape[];
  maxPx?: number;
}

export interface OverlayShape {
  readonly segs: readonly (readonly [Vec2, Vec2])[];
  readonly color: string;
  readonly label?: string;
  readonly at?: Vec2;
}

export interface RenderOutput {
  png: Uint8Array;
  width: number;
  height: number;
  /** Pixelů na mm papíru (pro odečet z obrázku). */
  pxPerMm: number;
  rect: RefRect;
}

/** Vykreslí výřez stránky do PNG. */
export async function renderRegion(doc: PdfDoc, input: RenderInput): Promise<RenderOutput> {
  const page = await doc.getPage(input.page);
  const base = page.getViewport({ scale: 1 });
  const W = base.width * MM;
  const H = base.height * MM;
  const r = clip(input.rect ?? { x0: 0, y0: 0, x1: W, y1: H }, W, H);
  const maxPx = Math.min(Math.max(input.maxPx ?? RENDER_MAX_PX, 200), 4000);
  const s = maxPx / (Math.max(r.x1 - r.x0, r.y1 - r.y0) / MM);
  const width = Math.max(1, Math.round(((r.x1 - r.x0) / MM) * s));
  const height = Math.max(1, Math.round(((r.y1 - r.y0) / MM) * s));
  const viewport = page.getViewport({ scale: s, offsetX: (-r.x0 / MM) * s, offsetY: (-(H - r.y1) / MM) * s });
  const factory = (doc as unknown as { canvasFactory: Factory }).canvasFactory;
  const entry = factory.create(width, height);
  try {
    await page.render({
      canvas: entry.canvas as never,
      canvasContext: entry.context as never,
      viewport,
      background: '#ffffff',
    }).promise;
    const px = (x: number, y: number): [number, number] => [((x - r.x0) / MM) * s, ((r.y1 - y) / MM) * s];
    drawMarks(entry.context, px, input);
    return { png: entry.canvas.toBuffer('image/png'), width, height, pxPerMm: s / MM, rect: r };
  } finally {
    factory.destroy(entry);
  }
}

type Px = (x: number, y: number) => [number, number];

/** Zvýraznění (červené obdélníky) a překryv dílů (barevné úsečky s číslem). */
function drawMarks(c: Canvas2D, px: Px, input: RenderInput): void {
  c.lineWidth = 2;
  for (const h of input.highlight ?? []) {
    c.strokeStyle = '#ff0000';
    const [x0, y0] = px(h.x0 - 1, h.y1 + 1);
    const [x1, y1] = px(h.x1 + 1, h.y0 - 1);
    c.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
  c.font = 'bold 14px sans-serif';
  for (const o of input.overlay ?? []) {
    c.strokeStyle = o.color;
    c.beginPath();
    for (const [a, b] of o.segs) {
      c.moveTo(...px(a.x, a.y));
      c.lineTo(...px(b.x, b.y));
    }
    c.stroke();
    if (!o.label || !o.at) continue;
    c.fillStyle = o.color;
    c.fillText(o.label, ...px(o.at.x, o.at.y));
  }
}

/** Výřez oříznutý na stránku; prázdný průnik = celá stránka. */
function clip(r: RefRect, W: number, H: number): RefRect {
  const c = {
    x0: Math.max(0, Math.min(r.x0, r.x1)),
    y0: Math.max(0, Math.min(r.y0, r.y1)),
    x1: Math.min(W, Math.max(r.x0, r.x1)),
    y1: Math.min(H, Math.max(r.y0, r.y1)),
  };
  return c.x1 - c.x0 > 0.5 && c.y1 - c.y0 > 0.5 ? c : { x0: 0, y0: 0, x1: W, y1: H };
}
