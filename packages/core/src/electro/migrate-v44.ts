// Migrace projektu 44 → 45 (rozhodnutí uživatele 2026-11-28): skupiny elektro dostanou vlastní odstíny –
// Data modrou (dřív tyrkys jako Zabezpečení), Řízení a signalizace vínovou (dřív červená jako Silnoproud).
// Mění se jen skupina, která má dosud původní barvu (barvu, kterou uživatel změnil, migrace nechá).
import { DEFAULT_ELECTRO_GROUPS, LEGACY_GROUP_COLORS } from './groups.ts';
import type { ElectroGroup } from './types.ts';

type Obj = Record<string, unknown>;

export function projectV44toV45(data: Obj): Obj {
  const groups = data['electroGroups'] as Record<string, ElectroGroup> | undefined;
  if (!groups) return data;
  const fresh = Object.fromEntries(DEFAULT_ELECTRO_GROUPS.map((g) => [g.id, g.color]));
  const electroGroups = Object.fromEntries(
    Object.entries(groups).map(([id, g]) => {
      const old = LEGACY_GROUP_COLORS[id];
      const color = fresh[id];
      return [id, old && color && g.color.toLowerCase() === old ? { ...g, color } : g];
    }),
  );
  return { ...data, electroGroups };
}
