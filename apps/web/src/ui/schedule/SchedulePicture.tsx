// Obrázek prvku v okně výkazu: tatáž kresba jako na výkrese (schedulePicture z jádra), v měřítku výkazu – jeden
// milimetr papíru má na obrazovce vždy stejně bodů, takže jde velikosti porovnat a nic se neořízne.
import { drawingToSvg, schedulePicture, type Model, type ScheduleDef } from '@bim-light/core';
import { svgHtml } from '../kit/svg-html.ts';

/** Bodů obrazovky na 1 mm papíru a okraj kolem obrázku (i s okrajem karty). */
const PX_PER_MM = 4;
const PAD_PX = 48;

/** Šířka nejširšího obrázku výkazu na obrazovce (px); bez obrázků 0. */
export const widestPicture = (m: Model, def: ScheduleDef, ids: readonly (string | undefined)[]) => {
  const w = Math.max(0, ...ids.map((id) => schedulePicture(m, def, id)?.w ?? 0));
  return w && Math.ceil(w * PX_PER_MM) + PAD_PX;
};

export function SchedulePicture(p: { m: Model; def: ScheduleDef; id: string | undefined; label: string }) {
  const pic = schedulePicture(p.m, p.def, p.id);
  if (!pic) return null;
  const { svg } = drawingToSvg(
    { scale: 1, primitives: pic.primitives },
    {
      pens: p.m.display.penTable,
      box: { min: { x: 0, y: 0 }, max: { x: pic.w, y: pic.h } },
      widthPx: Math.round(pic.w * PX_PER_MM),
      lineBoost: 1,
    },
  );
  return (
    <span
      class="schedule-picture"
      role="img"
      aria-label={p.label}
      data-testid="schedule-picture"
      dangerouslySetInnerHTML={svgHtml(svg)}
    />
  );
}
