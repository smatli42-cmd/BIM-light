// SVG → PNG pro AI v prohlížeči (K6b): kresba z drawing.render se vykreslí do canvasu a pošle AI jako obrázek,
// aby si výsledek prohlédla a opravila sama (navrh-schodiste-ai B2 bod 4). Obdoba resvg v mostu (mcp/png.ts).
// Bílé pozadí jako na papíře; delší strana nejvýš MAX_PX (víc obrázek nezlepší a stojí tokeny).
import type { ToPng } from './ai-exec.ts';

export const MAX_PX = 1600;

/** Rozměr obrázku: poměr stran zachovaný, delší strana nejvýš MAX_PX, aspoň 1 px. */
export function pngSize(width: number, height: number): { w: number; h: number } {
  const k = Math.min(1, MAX_PX / Math.max(width, height, 1));
  return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG se nepodařilo načíst'));
    img.src = src;
  });
}

export const svgToPng: ToPng = async (svg, width, height) => {
  const { w, h } = pngSize(width, height);
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2D není k dispozici');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
};
