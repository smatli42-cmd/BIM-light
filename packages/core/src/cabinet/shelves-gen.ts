// Nastavitelné police přihrádky (navrh-editor-skrine 2.3): rovnoměrně ve výšce přihrádky, za čelem korpusu.
import type { GridRect } from '../panel-grid/types.ts';
import { SHELF_SETBACK, type Ctx } from './corpus.ts';
import { overlayOf } from './fronts.ts';
import type { Gen } from './spaces.ts';
import type { CabinetSpace } from './types.ts';

const key = (path: readonly number[]) => path.join('.') || 'r';

export function shelves(
  ctx: Ctx,
  path: readonly number[],
  r: GridRect,
  sp: Pick<CabinetSpace, 'shelves' | 'front' | 'overlay'>,
): Gen[] {
  const { t, D } = ctx;
  const n = sp.shelves;
  // Za vloženým čelem police ustoupí o tloušťku čela (čelo stojí v otvoru korpusu).
  const y0 =
    ctx.y0 +
    (sp.front !== 'none' && overlayOf(sp) === 'inset' ? t(sp.front === 'filler' ? 'filler' : 'door') : 0);
  const st = t('shelfAdjustable');
  const gap = (r.z1 - r.z0 - n * st) / (n + 1);
  if (n <= 0 || gap <= 0) return [];
  return Array.from({ length: n }, (_, i) => ({
    role: 'shelfAdjustable' as const,
    name: `police ${i + 1}`,
    gen: `shelf:${key(path)}:${i}`,
    orientation: 'flat' as const,
    x: r.x0,
    y: y0 + SHELF_SETBACK,
    z: r.z0 + gap * (i + 1) + st * i,
    length: r.x1 - r.x0,
    width: D - t('back') - y0 - SHELF_SETBACK,
    thickness: st,
  }));
}
