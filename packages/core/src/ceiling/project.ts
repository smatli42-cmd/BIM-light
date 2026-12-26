// Podhledy v projektu verze 179: prázdné části, aby starší soubor šel otevřít (vývojová fáze, bez převodu).
import { CATEGORY_GRAPHICS } from '../style/presets/defaults.ts';
import type { DisplaySettings } from '../style/types.ts';

function withCeilingDisplay(d: DisplaySettings): DisplaySettings {
  const ceiling = d.categoryGraphics.ceiling ?? CATEGORY_GRAPHICS.ceiling;
  return { ...d, categoryGraphics: { ...d.categoryGraphics, ...(ceiling && { ceiling }) } };
}

export const withCeilings = <T extends Record<string, unknown>>(data: T): T => ({
  ...data,
  ceilings: data['ceilings'] ?? {},
  ceilingTypes: data['ceilingTypes'] ?? {},
  ...(data['display'] ? { display: withCeilingDisplay(data['display'] as DisplaySettings) } : {}),
});
