// Migrace projektu 52 → 53 (kování oken a dveří, doplněk uživatele 2026-11-29): typ bez kování dostane
// výchozí kování podle druhu a šablony; Výpis oken a dveří dostane sloupec Kování.
import { defaultHardware } from './hardware.ts';
import type { WindowKind } from './types.ts';

type Obj = Record<string, unknown>;

export function projectV52toV53(data: Obj): Obj {
  const types = (data['windowTypes'] ?? {}) as Record<string, Obj>;
  const out = Object.fromEntries(
    Object.entries(types).map(([k, t]) => {
      if (t['hardware']) return [k, t];
      const lib = t['library'] as { itemId?: string } | undefined;
      return [k, { ...t, hardware: defaultHardware(t['kind'] as WindowKind, lib?.itemId ?? '') }];
    }),
  );
  // Výpis oken a dveří dostane sloupec Kování (když ho uživatel nezměnil – má výchozí sloupce).
  const schedules = (data['schedules'] ?? {}) as Record<string, Obj>;
  const w = schedules['schedule-windows'];
  const fields = (w?.['fields'] ?? []) as string[];
  const withCol =
    w && !fields.includes('hardware')
      ? { ...schedules, 'schedule-windows': { ...w, fields: [...fields, 'hardware'] } }
      : schedules;
  return { ...data, windowTypes: out, schedules: withCol };
}
