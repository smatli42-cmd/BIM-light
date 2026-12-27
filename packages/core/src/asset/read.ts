// Nahraný soubor → záznam projektu (atyp A6): druh se pozná z obsahu, ne z přípony ani z toho, co o sobě soubor tvrdí.
import { fromBase64, toBase64, toUtf8, utf8 } from './base64.ts';
import { pngSize } from './png.ts';
import { svgArt } from './svg.ts';
import {
  ASSET_MAX_BYTES,
  AssetError,
  refuse,
  type Art,
  type ArtShape,
  type Asset,
  type PngAsset,
  type ShapesAsset,
} from './types.ts';

const TOO_BIG = 'Soubor je větší než 1 MB. Zmenšete ho.';
const PNG_PREFIX = 'data:image/png;base64,';

/** Název bez cesty a řídicích znaků, nejvýš 80 znaků. */
export function assetName(raw: string): string {
  const name = (raw.split(/[\\/]/).pop() ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim();
  return name.slice(-80) || 'logo';
}

function bytesOf(data: string): Uint8Array {
  const m = /^data:([^,;]*)((?:;[^,;]*)*),/.exec(data.slice(0, 200));
  // Prostý text SVG.
  if (!m) {
    if (data.length > ASSET_MAX_BYTES) return refuse(TOO_BIG);
    const bytes = toUtf8(data);
    return bytes.length > ASSET_MAX_BYTES ? refuse(TOO_BIG) : bytes;
  }
  if (!/;base64$/i.test(m[2] ?? '')) return refuse('Data souboru musí být v base64.');
  const body = data.slice(m[0].length);
  if (body.length > Math.ceil(ASSET_MAX_BYTES / 3) * 4 + 1000) return refuse(TOO_BIG);
  const bytes = fromBase64(body) ?? refuse('Data souboru jsou poškozená.');
  return bytes.length > ASSET_MAX_BYTES ? refuse(TOO_BIG) : bytes;
}

/** Záznam souboru bez id; soubor, který nejde použít, = AssetError s důvodem pro uživatele. */
export function readAsset(name: string, data: string): Omit<ShapesAsset, 'id'> | Omit<PngAsset, 'id'> {
  const bytes = bytesOf(data);
  if (!bytes.length) refuse('Soubor je prázdný.');
  if (bytes[0] === 137)
    return { kind: 'png', name: assetName(name), ...pngSize(bytes), data: PNG_PREFIX + toBase64(bytes) };
  const text = utf8(bytes);
  if (text === null || !/^[\uFEFF\s]*</.test(text)) return refuse('Soubor musí být SVG nebo PNG.');
  return { kind: 'shapes', name: assetName(name), ...svgArt(text) };
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function shapesFine(a: Partial<Art>): boolean {
  const ok = isNum(a.width) && isNum(a.height) && a.width > 0 && a.height > 0 && Array.isArray(a.shapes);
  return (
    ok &&
    a.shapes?.every(
      (s: ArtShape | undefined) =>
        !!s &&
        /^#[0-9a-f]{6}$/i.test(s.color) &&
        Array.isArray(s.rings) &&
        s.rings.length > 0 &&
        s.rings.every((r) => Array.isArray(r) && r.length >= 6 && r.length % 2 === 0 && r.every(isNum)),
    ) === true
  );
}

const checked = new WeakMap<object, boolean>();

/** Jde záznam nakreslit? Poškozený soubor v projektu = rámeček s křížkem (základ 35). */
export function assetFine(a: Asset | undefined): boolean {
  if (!a || typeof a !== 'object') return false;
  const known = checked.get(a);
  if (known !== undefined) return known;
  let fine = false;
  try {
    if (a.kind === 'shapes') fine = shapesFine(a);
    else if (a.kind === 'png' && typeof a.data === 'string' && a.data.startsWith(PNG_PREFIX)) {
      const s = pngSize(fromBase64(a.data.slice(PNG_PREFIX.length)) ?? new Uint8Array());
      fine = s.width === a.width && s.height === a.height;
    }
  } catch (e) {
    if (!(e instanceof AssetError)) throw e;
  }
  checked.set(a, fine);
  return fine;
}

/** Poměr výšky k šířce. */
export const ratioOf = (a: Pick<Asset, 'width' | 'height'>): number => a.height / a.width;
