// Navázaný přepočet zábradlí po každém příkazu (jako otvory schodiště): úsek, jehož hostitel (schodiště,
// deska) zmizel, se z trasy vypustí; zábradlí bez úseků se smaže (Revit smaže zábradlí se schodištěm).
// Úsek po hraně desky drží své hrany i po změně obrysu – čísla bodů se přemapují podle polohy (revize 25-1,
// edge-remap.ts). Jinak se hostované úseky nepřepisují – trasa se počítá z hostitele při každém použití.
import type { Model } from '../model/types.ts';
import { remapEdgeSpan } from './edge-remap.ts';
import type { Railing, RailingSegment } from './types.ts';

const hostExists = (m: Model, s: RailingSegment): boolean =>
  s.kind === 'stair'
    ? !!m.stairs?.[s.stairId]
    : s.kind === 'slab-edge'
      ? m.elements[s.slabId]?.category === 'slab'
      : true;

/**
 * Úsek po hraně desky po změně jejího obrysu: stejný úsek s novými čísly, nebo null (hrany zmizely). Přemapuje
 * se jen úsek, který příkaz sám nezměnil (kopie, nové zábradlí a zrcadlení si čísla nastavují samy).
 */
function followEdge(before: Model, after: Model, s: RailingSegment, was?: RailingSegment) {
  if (s.kind !== 'slab-edge' || was?.kind !== 'slab-edge') return s;
  if (was.slabId !== s.slabId || was.from !== s.from || was.to !== s.to) return s;
  const old = before.elements[s.slabId];
  const now = after.elements[s.slabId];
  if (old?.category !== 'slab' || now?.category !== 'slab' || old.outline === now.outline) return s;
  const span = remapEdgeSpan(old.outline, now.outline, s);
  if (!span) return null;
  return span.from === s.from && span.to === s.to ? s : { ...s, ...span };
}

/** Podlaží zábradlí: přesune-li se hostitel (schodiště, deska) na jiné, zábradlí na jeho podlaží jde s ním. */
function followStorey(before: Model, after: Model, r: Railing): Railing {
  for (const s of r.segments) {
    const at = (m: Model) =>
      s.kind === 'stair' ? m.stairs?.[s.stairId] : s.kind === 'slab-edge' ? m.elements[s.slabId] : undefined;
    const [was, now] = [at(before)?.storeyId, at(after)?.storeyId];
    if (was && now && was !== now && r.storeyId === was) return { ...r, storeyId: now };
  }
  return r;
}

/** `notes` = upozornění příkazu: úsek nebo celé zábradlí, které zaniklo s hranou desky. */
export function followRailings(before: Model, after: Model, notes?: string[]): Model {
  const list = Object.values(after.railings ?? {});
  if (!list.length) return after;
  if (before.stairs === after.stairs && before.elements === after.elements) return after;
  let changed = false;
  const lost = { railings: 0, segments: 0 };
  const railings: Record<string, Railing> = {};
  for (const r0 of list) {
    const r = followStorey(before, after, r0);
    changed ||= r !== r0;
    const was = before.railings?.[r.id]?.segments;
    let edgeGone = false;
    const segments = r.segments.flatMap((s, i) => {
      if (!hostExists(after, s)) return [];
      const next = followEdge(before, after, s, was?.[i]);
      edgeGone ||= next === null;
      return next ? [next] : [];
    });
    if (segments.length === r.segments.length && segments.every((s, i) => s === r.segments[i])) {
      railings[r.id] = r;
      continue;
    }
    changed = true;
    if (segments.length) railings[r.id] = { ...r, segments };
    if (edgeGone) lost[segments.length ? 'segments' : 'railings']++;
  }
  if (lost.railings) notes?.push('Zábradlí na hraně desky zaniklo s hranou (Zpět ho vrátí).');
  if (lost.segments) notes?.push('Úsek zábradlí na hraně desky zanikl s hranou (Zpět ho vrátí).');
  return changed ? { ...after, railings } : after;
}
