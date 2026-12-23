// Vzorce měkkého povrchu podle cesty (STAV-calouneni 4): `parts.c.shape.depth`, `shape.radius`, `shape.pitch` nebo
// `shape.pitch[1]` a tloušťky vrstev `shape.cover.t`, `shape.buttons.d`. Editor i AI tak mění jedno číslo tvaru.
import type { CushionShape } from '../cushion-types.ts';
import type { Formula, PartShape } from '../custom-types.ts';

export const CUSHION_FIELDS = [
  'pitch',
  'pitch[0]',
  'pitch[1]',
  'depth',
  'radius',
  'base.t',
  'cover.t',
  'buttons.d',
  'piping.d',
] as const;
export type CushionField = (typeof CUSHION_FIELDS)[number];

const LAYER = { 'base.t': 'base', 'cover.t': 'cover', 'buttons.d': 'buttons', 'piping.d': 'piping' } as const;
const isLayer = (f: CushionField): f is keyof typeof LAYER => f in LAYER;

const pair = (s: CushionShape) => (Array.isArray(s.pitch) ? (s.pitch as readonly [Formula, Formula]) : null);

/** Vzorec měkkého povrchu; undefined = pole tvar nemá (vrstva chybí, rozteč je jedna). */
export function cushionFormula(s: PartShape | undefined, field: CushionField): Formula | undefined {
  if (s?.kind !== 'cushion') return undefined;
  if (field === 'base.t') return s.base?.t;
  if (field === 'cover.t') return s.cover?.t;
  if (field === 'buttons.d') return s.buttons?.d;
  if (field === 'piping.d') return s.piping?.d;
  if (field === 'depth' || field === 'radius') return s[field];
  const both = pair(s);
  if (field === 'pitch') return both ? undefined : (s.pitch as Formula | undefined);
  return both?.[field === 'pitch[0]' ? 0 : 1];
}

/** Měkký povrch s novým vzorcem; vrstva, kterou tvar nemá, se tím nepřidá (chybí jí materiál). */
export function withCushionFormula(s: PartShape, field: CushionField, f: Formula | null): PartShape {
  if (s.kind !== 'cushion') return s;
  if (isLayer(field)) {
    const layer = s[LAYER[field]];
    return layer ? { ...s, [LAYER[field]]: { ...layer, [field.slice(-1)]: f ?? '0' } } : s;
  }
  if (field === 'depth' || field === 'radius') return { ...s, [field]: f ?? '0' };
  if (field === 'pitch') return { ...s, pitch: f ?? '0' };
  const both = pair(s) ?? [s.pitch as Formula, s.pitch as Formula];
  return { ...s, pitch: field === 'pitch[0]' ? [f ?? '0', both[1]] : [both[0], f ?? '0'] };
}
