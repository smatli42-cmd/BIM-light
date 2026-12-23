// Obrázky na papíře (logo kanceláře v razítku, výkresy V3): data URL z informací o projektu se načte jednou
// do mezipaměti; po načtení se plátno překreslí. Obrázek se vejde do obdélníku se zachováním poměru stran.
import type { Viewport } from '../../canvas/viewport.ts';
import { pictureOf } from '../../render/image-cache.ts';

export interface PaperImageDraw {
  readonly rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly src: string;
}

/** Nakreslí obrázky (obdélník v mm papíru, y nahoru) do plátna přes výřez papíru. */
export function paintImages(ctx: CanvasRenderingContext2D, v: Viewport, images: readonly PaperImageDraw[]) {
  for (const it of images) {
    const img = pictureOf(it.src);
    if (!img) continue;
    const k = Math.min(it.rect.w / img.naturalWidth, it.rect.h / img.naturalHeight);
    const w = img.naturalWidth * k;
    const h = img.naturalHeight * k;
    const x = it.rect.x + (it.rect.w - w) / 2;
    const y = it.rect.y + (it.rect.h - h) / 2;
    const a = v.toScreen({ x, y: y + h });
    ctx.drawImage(img, a.x, a.y, w * v.s, h * v.s);
  }
}
