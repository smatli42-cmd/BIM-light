// Model pro vedlejší vlákno: pošlou se jen změněné části a v nich jen změněné záznamy. Nezměněné záznamy zůstanou na
// druhé straně tytéž objekty, takže se tam po malé změně přepočítá jen to, čeho se týká.
import type { Model } from '@bim-light/core';

type Rec = Record<string, unknown>;

/** Změna jedné části: celá hodnota, nebo jen změněné a smazané záznamy. */
type PartDelta =
  | { readonly key: string; readonly value: unknown }
  | { readonly key: string; readonly set: Rec; readonly gone: readonly string[] };

export type ModelDelta = readonly PartDelta[];

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function partDelta(key: string, a: unknown, b: unknown): PartDelta {
  if (!isRec(a) || !isRec(b)) return { key, value: b };
  const set = Object.fromEntries(Object.entries(b).filter(([k, v]) => a[k] !== v));
  return { key, set, gone: Object.keys(a).filter((k) => !(k in b)) };
}

/** Co se od `old` změnilo; null = pošle se vše. */
export function modelDelta(old: Model | null, next: Model): ModelDelta {
  const [a, b] = [(old ?? {}) as unknown as Rec, next as unknown as Rec];
  // Část, která z modelu zmizela (terén), se pošle jako prázdná – na druhé straně zmizí také (RD-23).
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((k) => a[k] !== b[k])
    .map((k) => partDelta(k, a[k], b[k]));
}

/** Model na druhé straně po změně; nezměněné části a záznamy jsou tytéž objekty. */
export function applyDelta(old: Model | null, delta: ModelDelta): Model {
  const lost = new Set(delta.flatMap((d) => ('value' in d && d.value === undefined ? [d.key] : [])));
  const out: Rec = Object.fromEntries(Object.entries(old ?? {}).filter(([k]) => !lost.has(k)));
  for (const d of delta) {
    if ('value' in d) {
      if (!lost.has(d.key)) out[d.key] = d.value;
      continue;
    }
    const gone = new Set(d.gone);
    const kept = Object.entries(out[d.key] as Rec).filter(([k]) => !gone.has(k));
    out[d.key] = { ...Object.fromEntries(kept), ...d.set };
  }
  return out as unknown as Model;
}
