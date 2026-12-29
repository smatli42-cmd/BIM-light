// 195 → 196 (docs/navrh-podhledy.md, P9): akustická skladba PO6 převzatá z knihovny dostane údaj o děrování, aby se kreslila
// děrovaná. Skladba s vlastním dělením i všechny ostatní zůstanou, jak jsou.
type Data = Record<string, unknown>;
const isData = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v);

export function perforatedCeilings(data: Data): Data {
  const types = data['ceilingTypes'];
  if (!isData(types)) return data;
  const plain = (t: unknown): t is Data =>
    isData(t) && !t['panel'] && isData(t['source']) && t['source']['itemId'] === 'po6';
  if (!Object.values(types).some(plain)) return data;
  const panel = { kind: 'perforated', hole: 8, pitch: 18 };
  return {
    ...data,
    ceilingTypes: Object.fromEntries(
      Object.entries(types).map(([id, t]) => [id, plain(t) ? { ...t, panel } : t]),
    ),
  };
}
