// Obrázky z `data:` adres (logo v razítku, letecký snímek v situaci): načtou se jednou do mezipaměti a po načtení
// se plátna překreslí.
const cache = new Map<string, HTMLImageElement>();
/** Nejvýš tolik obrázků v paměti (nejdéle nepoužitý se zahodí). */
const CACHE_MAX = 8;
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

/** Posluchač „obrázek se načetl“ (překreslit); vrátí odhlášení. */
export function onImageLoaded(f: () => void): () => void {
  waiting.add(f);
  return () => waiting.delete(f);
}
