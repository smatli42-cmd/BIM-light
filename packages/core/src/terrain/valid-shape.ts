// Tvar cizích dat pozemku: čísla, body, obrysy a dny.
export type Rec = Readonly<Record<string, unknown>>;
export const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
export const finite = (...v: unknown[]) => v.every((x) => typeof x === 'number' && Number.isFinite(x));
export const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const isPoint = (p: unknown) => Array.isArray(p) && p.length === 2 && finite(...(p as unknown[]));
export const isRing = (r: unknown) => Array.isArray(r) && r.length >= 3 && (r as unknown[]).every(isPoint);
