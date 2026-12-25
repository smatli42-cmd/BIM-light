// Obrázky z `data:` adres (logo v razítku, letecký snímek v situaci): načtou se jednou do mezipaměti a po načtení
// se plátna překreslí.
const cache = new Map<string, HTMLImageElement>();
/** Nejvýš tolik obrázků v paměti (nejdéle nepoužitý se zahodí). */
const CACHE_MAX = 24;
const waiting = new Set<() => void>();

/** Obrázek z data URL (null, dokud se nenačte – pak zavolá posluchače překreslení). */
export function pictureOf(src: string): HTMLImageElement | null {
  let img = cache.get(src);
  if (img) cache.delete(src);
  else {
    img = new Image();
    img.onload = () => waiting.forEach((f) => f());
    img.src = src;
  }
  cache.set(src, img);
  for (const old of cache.keys()) if (cache.size > CACHE_MAX) cache.delete(old);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

const tints = new WeakMap<HTMLImageElement, { readonly tint: string; readonly canvas: HTMLCanvasElement }>();

/** Průhledný obrázek přebarvený na jednu barvu; drží se poslední barva každého obrázku. */
export function tintedPicture(img: HTMLImageElement, tint: string): HTMLCanvasElement {
  const known = tints.get(img);
  if (known?.tint === tint) return known.canvas;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  tints.set(img, { tint, canvas });
  return canvas;
}

/** Posluchač „obrázek se načetl“ (překreslit); vrátí odhlášení. */
export function onImageLoaded(f: () => void): () => void {
  waiting.add(f);
  return () => waiting.delete(f);
}
