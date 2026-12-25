// Bajty souboru DXF → text. Od verze 2007 je DXF v UTF-8, starší v kódové stránce `$DWGCODEPAGE` (české soubory
// ANSI_1250). Některé programy píšou UTF-8 i do starších verzí, proto rozhoduje obsah: platné UTF-8 = UTF-8,
// jinak kódová stránka. Jádro nemá TextDecoder (lib bez DOM), převod je vlastní.
import { DXF_LIMITS, DxfError } from './types.ts';

/** Horní polovina stránek 0x80–0xFF; „\ufffd“ = neobsazeno. */
const HIGH: Readonly<Record<string, string>> = {
  '1250':
    '€\ufffd‚\ufffd„…†‡\ufffd‰Š‹ŚŤŽŹ\ufffd‘’“”•–—\ufffd™š›śťžź' +
    '\u00a0ˇ˘Ł¤Ą¦§¨©Ş«¬\u00ad®Ż°±˛ł´µ¶·¸ąş»Ľ˝ľż' +
    'ŔÁÂĂÄĹĆÇČÉĘËĚÍÎĎĐŃŇÓÔŐÖ×ŘŮÚŰÜÝŢßŕáâăäĺćçčéęëěíîďđńňóôőö÷řůúűüýţ˙',
  '1252':
    '€\ufffd‚ƒ„…†‡ˆ‰Š‹Œ\ufffdŽ\ufffd\ufffd‘’“”•–—˜™š›œ\ufffdžŸ' +
    Array.from({ length: 96 }, (_, i) => String.fromCharCode(0xa0 + i)).join(''),
};

const CHUNK = 8192;

/** Text z kódů znaků po částech (dlouhé pole se do fromCharCode nevejde). */
function fromCodes(codes: Uint16Array, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += CHUNK)
    out += String.fromCharCode(...codes.subarray(i, Math.min(length, i + CHUNK)));
  return out;
}

const cont = (b: number | undefined): b is number => b !== undefined && (b & 0xc0) === 0x80;

/** Délka platné sekvence UTF-8 od `i`; 0 = neplatná. */
function sequence(b: Uint8Array, i: number): number {
  const c = b[i] as number;
  if (c < 0x80) return 1;
  if (c >= 0xc2 && c < 0xe0) return cont(b[i + 1]) ? 2 : 0;
  if (c >= 0xe0 && c < 0xf0) return cont(b[i + 1]) && cont(b[i + 2]) ? 3 : 0;
  if (c >= 0xf0 && c < 0xf5) return cont(b[i + 1]) && cont(b[i + 2]) && cont(b[i + 3]) ? 4 : 0;
  return 0;
}

/** Dekóduje UTF-8; null = bajty UTF-8 nejsou. */
function utf8(b: Uint8Array): string | null {
  const out = new Uint16Array(b.length);
  let n = 0;
  let i = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? 3 : 0;
  while (i < b.length) {
    const len = sequence(b, i);
    if (!len) return null;
    const at = (k: number) => (b[i + k] as number) & 0x3f;
    const c = b[i] as number;
    if (len === 1) out[n++] = c;
    else if (len === 2) out[n++] = ((c & 0x1f) << 6) | at(1);
    else if (len === 3) out[n++] = ((c & 0x0f) << 12) | (at(1) << 6) | at(2);
    else {
      const cp = (((c & 0x07) << 18) | (at(1) << 12) | (at(2) << 6) | at(3)) - 0x10000;
      out[n++] = 0xd800 + (cp >> 10);
      out[n++] = 0xdc00 + (cp & 0x3ff);
    }
    i += len;
  }
  return fromCodes(out, n);
}

function codepage(b: Uint8Array, high: string): string {
  const out = new Uint16Array(b.length);
  for (let i = 0; i < b.length; i++) {
    const c = b[i] as number;
    out[i] = c < 0x80 ? c : high.charCodeAt(c - 0x80);
  }
  return fromCodes(out, b.length);
}

const ascii = (b: Uint8Array, n: number) => String.fromCharCode(...b.subarray(0, n));

export const DWG_ADVICE =
  'Soubor je DWG, ten program číst neumí. Požádej geodeta o DXF, nebo ho ulož z AutoCADu (Uložit jako › DXF). Převeď ho klidně i zdarma: ODA File Converter nebo LibreDWG.';
export const isDwg = (head: string): boolean => /^AC\d{4}/.test(head);

/** Soubor, který textovým DXF není, dostane radu, co s ním. */
function checkKind(b: Uint8Array) {
  if (b.length > DXF_LIMITS.size) tooBig(b.length);
  const head = ascii(b, 22);
  if (isDwg(head)) throw new DxfError(DWG_ADVICE);
  if (head.startsWith('AutoCAD Binary DXF'))
    throw new DxfError('Soubor je binární DXF. Ulož výkres znovu jako textové (ASCII) DXF.');
}

export function tooBig(size: number): never {
  const mb = (v: number) => Math.round(v / 1e6);
  throw new DxfError(
    `Soubor je moc velký (${mb(size)} MB, nejvýš ${mb(DXF_LIMITS.size)} MB). Ulož do DXF jen potřebné značky.`,
  );
}

/** Text souboru DXF z bajtů (kódování podle obsahu a `$DWGCODEPAGE`). */
export function decodeDxf(bytes: Uint8Array): string {
  checkKind(bytes);
  const direct = utf8(bytes);
  if (direct !== null) return direct;
  const head = ascii(bytes, Math.min(bytes.length, CHUNK));
  const page = /\$DWGCODEPAGE\s+3\s+(?:ANSI_|DOS)?(\d+)/i.exec(head)?.[1] ?? '1250';
  return codepage(bytes, HIGH[page] ?? (HIGH['1252'] as string));
}
