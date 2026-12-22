// Barva skupiny materiálu v editoru šablony: materiál typu, který šablonu používá, jinak neutrální barvy podle
// pořadí skupiny (šablona sama materiály nemá).
import type { CustomTemplate, Model } from '@bim-light/core';
import { FURNITURE_FALLBACK_COLOR as FALLBACK_COLOR } from '@bim-light/core';
import { templateUses } from './texts.ts';

export function roleMaterial(m: Model, t: CustomTemplate, role: string) {
  const id = templateUses(m, t.id).types[0]?.materials[role];
  return id ? m.materials[id] : undefined;
}

export const roleColor = (m: Model, t: CustomTemplate, role: string): string =>
  roleMaterial(m, t, role)?.color ?? FALLBACK_COLOR;
