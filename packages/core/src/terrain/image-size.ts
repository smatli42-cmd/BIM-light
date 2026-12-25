// Rozměr uloženého obrázku podkladu z jeho hlavičky: JPEG (snímky, mapy) i PNG (průhledná technická mapa).
import { fromBase64 } from './base64.ts';
import { jpegSize } from './cuzk/replies.ts';
import { pngSize } from './png.ts';

/** Bajty a rozměr obrázku z `data:` adresy; poškozený nebo jiný druh null. */
export function imageBytes(
  data: string,
): { readonly bytes: Uint8Array; readonly size: { w: number; h: number } } | null {
  const bytes = fromBase64(data.slice(data.indexOf(',') + 1));
  const size = bytes && (jpegSize(bytes) ?? pngSize(bytes));
  return bytes && size && { bytes, size };
}
