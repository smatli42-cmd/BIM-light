// Hluboká kopie parametrů příkazu (revize 01-3). Parametry jsou JSON data; příkaz si je může uložit do modelu
// (např. `wall.create` ukládá `path`), takže kopie brání tomu, aby pozdější změna objektu volajícím
// (bod přepisovaný při tažení myší) změnila model nebo snímky Zpět mimo příkaz.
// `structuredClone` jádro nemá (lib ES2022 bez DOM a Node).

export function copyParams<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v: unknown) => copyParams(v)) as T;
  if (value === null || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = copyParams(v);
  return out as T;
}
