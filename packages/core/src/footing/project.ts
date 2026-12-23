// Základy v projektu verze 155: prázdné části, aby starší soubor šel otevřít (vývojová fáze, bez převodu).
import { withFoundationLayer } from '../style/presets/foundation-layer.ts';
import { CATEGORY_GRAPHICS } from '../style/presets/defaults.ts';
import type { DisplaySettings } from '../style/types.ts';

/** Vrstva Základy a grafika kategorie (šrafa materiálu v řezu) ve starším nastavení zobrazení. */
function withFootingDisplay(d: DisplaySettings): DisplaySettings {
  const footing = d.categoryGraphics.footing ?? CATEGORY_GRAPHICS.footing;
  return withFoundationLayer({
    ...d,
    categoryGraphics: { ...d.categoryGraphics, ...(footing && { footing }) },
  });
}

type Obj = Record<string, unknown>;

export const withFootings = <T extends Obj>(data: T): T => ({
  ...data,
  footings: data['footings'] ?? {},
  footingTypes: data['footingTypes'] ?? {},
  ...(data['display'] ? { display: withFootingDisplay(data['display'] as DisplaySettings) } : {}),
});
