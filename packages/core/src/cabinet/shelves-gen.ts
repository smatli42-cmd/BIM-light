// Nastavitelné police přihrádky (navrh-editor-skrine 2.3): rovnoměrně ve výšce přihrádky, za čelem korpusu.
// Výsuvné police (mezera z testu pult recepce, 2026-12-18) jsou spodní z nich: deska zúžená o výsuvy po
// stranách (RUNNER), hloubka = délka výsuvu (po 50, 250–650) – klíč `pullout:<přihrádka>:<i>`.
import type { GridRect } from '../panel-grid/types.ts';
import { MAX_RUNNER, MIN_RUNNER, RUNNER, RUNNER_STEP } from './drawers.ts';
import { SHELF_SETBACK, type Ctx } from './corpus.ts';
import { overlayOf } from './fronts.ts';
import type { Gen } from './spaces.ts';
import type { CabinetSpace } from './types.ts';

const key = (path: readonly number[]) => path.join('.') || 'r';

/** Výsuvná police (generovaná `pullout:`). */
export const isPullout = (b: { readonly gen?: string | undefined }) => !!b.gen?.startsWith('pullout:');

export function shelves(
  ctx: Ctx,
  path: readonly number[],
  r: GridRect,
  sp: Pick<CabinetSpace, 'shelves' | 'pullOuts' | 'front' | 'overlay'>,
): Gen[] {
  const { t, D } = ctx;
  const pull = sp.pullOuts ?? 0;
  const n = sp.shelves + pull;
  // Za vloženým čelem police ustoupí o tloušťku čela (čelo stojí v otvoru korpusu).
  const y0 =
    ctx.y0 +
    (sp.front !== 'none' && overlayOf(sp) === 'inset' ? t(sp.front === 'filler' ? 'filler' : 'door') : 0);
  const st = t('shelfAdjustable');
  const gap = (r.z1 - r.z0 - n * st) / (n + 1);
  if (n <= 0 || gap <= 0) return [];
  const width = D - t('back') - y0 - SHELF_SETBACK;
  const run = Math.min(MAX_RUNNER, Math.floor(width / RUNNER_STEP) * RUNNER_STEP);
  return Array.from({ length: n }, (_, i) => {
    const z = r.z0 + gap * (i + 1) + st * i;
    const common = { role: 'shelfAdjustable' as const, orientation: 'flat' as const, z, thickness: st };
    if (i < pull && run >= MIN_RUNNER)
      return {
        ...common,
        name: `výsuvná police ${i + 1}`,
        gen: `pullout:${key(path)}:${i}`,
        ...{ x: r.x0 + RUNNER, y: y0 + SHELF_SETBACK, length: r.x1 - r.x0 - 2 * RUNNER, width: run },
      };
    const j = i - pull;
    return {
      ...common,
      name: `police ${j + 1}`,
      gen: `shelf:${key(path)}:${j}`,
      ...{ x: r.x0, y: y0 + SHELF_SETBACK, length: r.x1 - r.x0, width },
    };
  });
}
