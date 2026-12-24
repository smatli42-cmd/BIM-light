// Otisk obsahu položky (návrh šablon a pohledů 5.3): podle otisků uložených při převzetí projekt pozná, co se
// od té doby změnilo v šabloně, co v projektu a co na obou stranách. Otisk nezávisí na pořadí klíčů; chybějící
// pole = undefined (stejně jako porovnání obsahu ve schránce).

/** JSON se seřazenými klíči, bez polí s hodnotou undefined. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((x) => stableJson(x ?? null)).join(',')}]`;
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    const keys = Object.keys(rec)
      .filter((k) => rec[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(rec[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Otisk textu (cyrb53, 53 bitů) jako krátký řetězec. */
export function textStamp(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export const fingerprint = (content: unknown): string => textStamp(stableJson(content));

/** Klíč položky v tabulce otisků projektu: část + id položky v šabloně. */
export const fingerprintKey = (slot: string, templateItemId: string): string => `${slot}/${templateItemId}`;
