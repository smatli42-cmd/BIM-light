// Base64 bez prohlížeče (základ 9): jádro nemá btoa ani atob.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const VALUE = new Map([...ALPHABET].map((c, i) => [c.charCodeAt(0), i]));

export function toBase64(bytes: Uint8Array): string {
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i] as number, bytes[i + 1], bytes[i + 2]];
    const v = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out.push(
      ALPHABET.charAt(v >> 18) +
        ALPHABET.charAt((v >> 12) & 63) +
        (b === undefined ? '=' : ALPHABET.charAt((v >> 6) & 63)) +
        (c === undefined ? '=' : ALPHABET.charAt(v & 63)),
    );
  }
  return out.join('');
}

/** Bajty textu base64; jiný znak nebo neúplný text = null. */
export function fromBase64(text: string): Uint8Array | null {
  const body = text.replace(/=+$/, '');
  if (text.length % 4 !== 0 || text.length - body.length > 2) return null;
  const out = new Uint8Array(Math.floor((body.length * 3) / 4));
  let [bits, n, at] = [0, 0, 0];
  for (let i = 0; i < body.length; i++) {
    const v = VALUE.get(body.charCodeAt(i));
    if (v === undefined) return null;
    bits = ((bits << 6) | v) & 0xffffff;
    n += 6;
    if (n >= 8) {
      n -= 8;
      out[at++] = (bits >> n) & 255;
    }
  }
  return out;
}
