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

type ShelfSpace = Pick<CabinetSpace, 'shelves' | 'pullOuts' | 'front' | 'overlay'>;

/** Hloubka police: za vloženým čelem ustoupí o tloušťku čela (čelo stojí v otvoru korpusu). */
function shelfDepth({ t, D, p, ...ctx }: Ctx, sp: ShelfSpace) {
  const inset = sp.front !== 'none' && overlayOf(sp) === 'inset';
  const y0 = ctx.y0 + (inset ? t(sp.front === 'filler' ? 'filler' : 'door') : 0);
  return { y0, width: D - t('back') - (p.backGap ?? 0) - y0 - SHELF_SETBACK };
}

/** Délka výsuvu výsuvné police (po 50, nejvýš 650). */
const pullRun = (width: number) => Math.min(MAX_RUNNER, Math.floor(width / RUNNER_STEP) * RUNNER_STEP);

/** Proč se výsuvná police do přihrádky nevejde (spacesProblem); null = vejde nebo žádná není. */
export function pulloutProblem(ctx: Ctx, r: GridRect, sp: ShelfSpace): string | null {
  if (!sp.pullOuts) return null;
  if (r.x1 - r.x0 - 2 * RUNNER < 100) return 'výsuvná police se do šířky nevejde';
  if (pullRun(shelfDepth(ctx, sp).width) < MIN_RUNNER)
    return `výsuvná police se do hloubky nevejde (výsuv aspoň ${MIN_RUNNER} mm)`;
  return null;
}

export function shelves(ctx: Ctx, path: readonly number[], r: GridRect, sp: ShelfSpace): Gen[] {
  // Nevejde-li se výsuvná police, hlásí to spacesProblem (příkaz selže); tady se jen vynechá.
  const pull = pulloutProblem(ctx, r, sp) ? 0 : (sp.pullOuts ?? 0);
  const n = sp.shelves + pull;
  const { y0, width } = shelfDepth(ctx, sp);
  const st = ctx.t('shelfAdjustable');
  const gap = (r.z1 - r.z0 - n * st) / (n + 1);
  if (n <= 0 || gap <= 0) return [];
  const run = pullRun(width);
  return Array.from({ length: n }, (_, i) => {
    const z = r.z0 + gap * (i + 1) + st * i;
    const common = { role: 'shelfAdjustable' as const, orientation: 'flat' as const, z, thickness: st };
    if (i < pull)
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
