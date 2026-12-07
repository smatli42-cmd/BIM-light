// Úpravy jedné výškové zóny (prvky stavby 9, návrh pohled-steny-edit): změna typu nebo horní hrany,
// rozdělení zóny ve výšce, sloučení s horní. Čisté funkce nad seznamem zón; příkazy covering.setZone /
// splitZone / removeZone je jen volají, okno výkresu obkladu i AI dostanou stejný výsledek.
import type { Id } from '../ids/index.ts';
import type { Room } from '../room/types.ts';
import type { CoveringZone, FaceSide } from './types.ts';
import { hasOverride } from './zones.ts';

/**
 * Změní zónu `index`. Index za poslední zónou (pás „nad zónami bez úpravy“) přidá zónu ke stropu
 * (dosavadní poslední zóna si svou horní hranu nechá).
 */
export function setZoneAt(
  zones: readonly CoveringZone[],
  index: number,
  patch: { typeId?: Id | null; top?: number | null },
): CoveringZone[] {
  const out = zones.map((z) => ({ typeId: z.typeId, top: z.top }));
  if (index === out.length) out.push({ typeId: null, top: null });
  const z = out[index];
  if (!z) return out;
  out[index] = {
    typeId: patch.typeId !== undefined ? patch.typeId : z.typeId,
    top: patch.top !== undefined ? patch.top : z.top,
  };
  return out;
}

/** Index zóny, do které padne výška `at` (nad čistou podlahou); za poslední hranou = zones.length. */
export function zoneIndexAt(zones: readonly CoveringZone[], at: number): number {
  const i = zones.findIndex((z) => z.top === null || at < z.top);
  return i < 0 ? zones.length : i;
}

/**
 * Rozdělí zónu ve výšce `at`: spodní díl končí v `at` a nese původní typ, horní díl má původní horní
 * hranu a typ `typeId` (nezadaný = původní). Výška na hraně nebo mimo zóny nic nerozdělí (null).
 */
export function splitZoneAt(
  zones: readonly CoveringZone[],
  at: number,
  typeId?: Id | null,
): CoveringZone[] | null {
  const i = zoneIndexAt(zones, at);
  const z = zones[i];
  const below = i > 0 ? (zones[i - 1]?.top ?? 0) : 0;
  if (!z || at <= below + 0.5 || (z.top !== null && at >= z.top - 0.5)) return null;
  const upper = { typeId: typeId !== undefined ? typeId : z.typeId, top: z.top };
  return [...zones.slice(0, i), { typeId: z.typeId, top: at }, upper, ...zones.slice(i + 1)];
}

/**
 * Sloučí zónu `index` se sousední: zóna zmizí a horní zóna převezme její rozsah; poslední zóna se slučuje
 * se spodní (spodní pak jde až ke stropu). Jediná zóna se nesloučí (null).
 */
export function removeZoneAt(zones: readonly CoveringZone[], index: number): CoveringZone[] | null {
  if (zones.length < 2 || index < 0 || index >= zones.length) return null;
  if (index === zones.length - 1) {
    const prev = zones[index - 1] as CoveringZone;
    return [...zones.slice(0, index - 1), { typeId: prev.typeId, top: (zones[index] as CoveringZone).top }];
  }
  return zones.filter((_, k) => k !== index);
}

/** Rozsah úpravy v pohledu: zóny místnosti, nebo jen kliknuté stěny. */
export type ZoneScope = 'room' | 'wall';

/**
 * Čí zóny se úpravou zóny na stěně mění: v rozsahu místnosti zóny místnosti, ale stěna s vlastními
 * zónami vždy svoje (co vidím, to měním); v rozsahu stěny vždy stěna (přepis se založí). Výsledek jsou
 * parametry `wallId` / `side` příkazů covering.setZone / splitZone / removeZone.
 */
export function zoneTarget(
  room: Room,
  wallId: Id,
  side: FaceSide,
  scope: ZoneScope,
): { wallId?: Id; side?: FaceSide } {
  return scope === 'wall' || hasOverride(room, wallId, side) ? { wallId, side } : {};
}
