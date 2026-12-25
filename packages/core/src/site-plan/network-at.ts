// Která síť technické mapy je pod kurzorem: hledá se nakreslený bod obrázku, takže klik do prázdna nic nikam neposílá.
import type { Model } from '../model/types.ts';
import { imageBytes } from '../terrain/image-size.ts';
import { pngAlpha } from '../terrain/png.ts';
import type { JtskPoint, NetworkLayer, SiteImage } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { shownImages } from './networks.ts';

type Alpha = ReturnType<typeof pngAlpha>;
const known = new WeakMap<SiteImage, Alpha>();

function alphaOf(i: SiteImage): Alpha {
  const hit = known.get(i);
  if (hit !== undefined) return hit;
  let a: Alpha;
  try {
    const own = imageBytes(i.data);
    a = own && pngAlpha(own.bytes);
  } catch {
    a = null;
  }
  known.set(i, a);
  return a;
}

/** Je do vzdálenosti `reach` (m) od bodu na obrázku něco nakreslené? Nečitelný obrázek = může být. */
function drawnNear(i: SiteImage, [e, n]: JtskPoint, reach: number): boolean {
  const { x0, y0, x1, y1 } = i.box;
  if (e < x0 || e > x1 || n < y0 || n > y1) return false;
  const a = alphaOf(i);
  if (!a) return true;
  const k = a.w / (x1 - x0);
  const [cx, cy, r] = [(e - x0) * k, (y1 - n) * (a.h / (y1 - y0)), Math.max(1, reach * k)];
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(a.h - 1, cy + r); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(a.w - 1, cx + r); x++)
      if (a.alpha[y * a.w + x] && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) return true;
  return false;
}

/** Druhy viditelných sítí do vzdálenosti `reach` (m) od bodu `at`. */
export const networkLayersAt = (
  m: Model,
  view: Pick<View, 'sitePlan'>,
  at: JtskPoint,
  reach: number,
): NetworkLayer[] => [
  ...new Set(shownImages(m, view).flatMap((i) => (i.layer && drawnNear(i, at, reach) ? [i.layer] : []))),
];
