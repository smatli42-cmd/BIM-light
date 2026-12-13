// Obrázky na papíře (logo kanceláře v razítku, výkresy V3): data URL z informací o projektu se načte jednou
// do mezipaměti; po načtení se plátno překreslí. Obrázek se vejde do obdélníku se zachováním poměru stran.
import type { Viewport } from '../../canvas/viewport.ts';

const cache = new Map<string, HTMLImageElement>();
/** Nejvýš tolik obrázků v paměti (starší logo po výměně zahodí). */
const CACHE_MAX = 4;
const waiting = new Set<() => void>();

/** Obrázek z data URL (null, dokud se nenačte – pak zavolá posluchače překreslení). */
function image(src: string): HTMLImageElement | null {
  let img = cache.get(src);
  if (!img) {
    img = new Image();
    img.onload = () => waiting.forEach((f) => f());
    img.src = src;
    cache.set(src, img);
    for (const old of cache.keys()) if (cache.size > CACHE_MAX) cache.delete(old);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Posluchač „obrázek se načetl“ (překreslit); vrátí odhlášení. */
export function onImageLoaded(f: () => void): () => void {
  waiting.add(f);
  return () => waiting.delete(f);
}

export interface PaperImageDraw {
  readonly rect: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly src: string;
}

/** Nakreslí obrázky (obdélník v mm papíru, y nahoru) do plátna přes výřez papíru. */
export function paintImages(ctx: CanvasRenderingContext2D, v: Viewport, images: readonly PaperImageDraw[]) {
  for (const it of images) {
    const img = image(it.src);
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
