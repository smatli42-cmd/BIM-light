// Jméno části kaslíku do panelu, kontroly a dotazu: „u trámu“, „u oceli“; stejná jména se očíslují po délce osy.
import { beamSection } from '../beam/geometry.ts';
import { isSteelProfile } from '../beam/profile.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { BoxPartLength } from './parts.ts';

function isSteel(m: Model, id: Id): boolean {
  const e = m.elements[id];
  if (e?.category !== 'beam') return false;
  const { type } = beamSection(m, e);
  return isSteelProfile(type?.profile) || m.materials[type?.materialId ?? '']?.category === 'Kov';
}

function plainName(m: Model, { beamIds }: BoxPartLength): string {
  const steel = beamIds.filter((id) => isSteel(m, id)).length;
  if (steel) return 'u oceli';
  return beamIds.length > 1 ? `u ${beamIds.length} trámů` : 'u trámu';
}

/** Jména částí v jejich pořadí. */
export function partNames(m: Model, parts: readonly BoxPartLength[]): string[] {
  const names = parts.map((p) => plainName(m, p));
  const start = (i: number) => Math.min(...(parts[i]?.spans.map(([s0]) => s0) ?? []));
  return names.map((name, i) => {
    const alike = names.flatMap((n, k) => (n === name ? [k] : []));
    if (alike.length < 2) return name;
    return `${name} ${alike.sort((a, b) => start(a) - start(b)).indexOf(i) + 1}`;
  });
}
