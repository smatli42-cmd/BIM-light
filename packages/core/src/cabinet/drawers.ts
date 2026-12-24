// Zásuvky přihrádky (připomínka uživatele 2026-12-11 / 5): obsah přihrádky „zásuvky × n“. Zásuvka = čelo
// (role čelo zásuvky) + zjednodušený korpus zásuvky (bočnice, dno, záda; role korpus zásuvky) na výsuvu.
// Čela si dělí obrys čela přihrádky se spárou jako dvířka; korpusy stojí ve světlosti přihrádky.
import type { GridRect } from '../panel-grid/types.ts';
import { DOOR_GAP, type Ctx } from './corpus.ts';
import { frontY, overlayOf } from './fronts.ts';
import type { Gen } from './spaces.ts';
import type { FrontCell } from './front-grid.ts';

/** Vůle výsuvu na každé straně korpusu zásuvky (mm, běžné kuličkové / skryté výsuvy). */
export const RUNNER = 13;
/** Délky výsuvů jdou po 50 mm; nejkratší výsuv. */
export const RUNNER_STEP = 50;
export const MIN_RUNNER = 250;
export const MAX_RUNNER = 650;
/** Odstup korpusu zásuvky od dna a od vrchu její části přihrádky. */
const BOX_BELOW = 10;
const BOX_ABOVE = 30;
/** Nejnižší korpus zásuvky; nižší se nevyrobí (zůstane jen čelo). */
const MIN_BOX = 50;

/** Zásuvky dílu `i` při rozdělení `count` zásuvek na `n` dílů: zbytek po jedné od prvního, aspoň jedna (RN-91). */
export const drawerShare = (count: number, n: number, i: number): number =>
  Math.max(1, Math.floor(count / n) + (i < count % n ? 1 : 0));

export const drawerCount = (sp: FrontCell) => sp.drawers ?? 3;

/**
 * Výšky čel zásuvek odspodu (fronta-nalezu-2 PK-7): podle poměrů `drawerHeights` (n malých + 1 velká),
 * jinak stejné; mezi čely spára jako mezi dvířky. Vrací spodní hranu a výšku každého čela.
 */
export function drawerSlots(sp: FrontCell, z0: number, z1: number): { z: number; h: number }[] {
  const n = drawerCount(sp);
  const w = sp.drawerHeights?.length === n ? sp.drawerHeights : Array<number>(n).fill(1);
  const sum = w.reduce((a, b) => a + b, 0);
  const free = z1 - z0 - (n - 1) * DOOR_GAP;
  let z = z0;
  return w.map((k) => {
    const slot = { z, h: (free * k) / sum };
    z += slot.h + DOOR_GAP;
    return slot;
  });
}

/** Nejnižší čelo zásuvky přihrádky (kontrola nejmenší zásuvky). */
export const lowestDrawer = (sp: FrontCell, z0: number, z1: number) =>
  Math.min(...drawerSlots(sp, z0, z1).map((s) => s.h));

/**
 * Zásuvky z příkazu (setSpace, setFront): drawerHeights určí i počet; nový počet bez poměrů nebo null
 * poměry zruší (zásuvky zase stejné).
 */
export function withDrawers<T extends FrontCell>(
  cell: T,
  drawers?: number,
  heights?: readonly number[] | null,
): T {
  if (heights)
    return { ...cell, drawers: heights.length, drawerHeights: heights.map((h) => Math.max(0.1, h)) };
  if (heights === undefined && drawers === undefined) return cell;
  const { drawerHeights: _h, ...rest } = cell;
  return (drawers !== undefined ? { ...rest, drawers: Math.round(drawers) } : rest) as T;
}

/** Parametr příkazů setSpace / setFront: poměry výšek čel zásuvek. */
export const DRAWER_HEIGHTS_SCHEMA = {
  oneOf: [
    {
      type: 'array',
      items: { type: 'number', exclusiveMinimum: 0 },
      minItems: 1,
      maxItems: 8,
      description:
        'nestejné zásuvky: poměry výšek čel odspodu, např. [2, 1, 1] = spodní dvojnásobná; počet zásuvek = délka pole',
    },
    { type: 'null', description: 'zásuvky zase stejně vysoké' },
  ],
} as const;

/** Čela zásuvek odspodu nahoru, mezi nimi spára jako mezi dvířky. */
export function drawerFronts(ctx: Ctx, gen: (i: number) => string, sp: FrontCell, fr: GridRect): Gen[] {
  const slots = drawerSlots(sp, fr.z0, fr.z1);
  const tf = ctx.t('drawerFront');
  return slots.map(({ z, h }, i) => ({
    role: 'drawerFront' as const,
    name: `čelo zásuvky ${i + 1}`,
    gen: gen(i),
    orientation: 'front' as const,
    x: fr.x0,
    y: frontY(ctx, sp, tf),
    overlay: overlayOf(sp),
    z,
    length: fr.x1 - fr.x0,
    width: h,
    thickness: tf,
  }));
}

/** Proč se korpus zásuvky do přihrádky nevejde (šířka r, hloubka, zadaná délka výsuvu); null = vejde. */
export function drawerBoxProblem(ctx: Ctx, r: GridRect, sp?: FrontCell): string | null {
  const tb = ctx.t('drawerBox');
  if (r.x1 - r.x0 - 2 * RUNNER < 2 * tb + 50) return 'korpus zásuvky se do šířky nevejde';
  const most = maxRunner(ctx);
  if (most < MIN_RUNNER) return `korpus zásuvky se do hloubky nevejde (výsuv aspoň ${MIN_RUNNER} mm)`;
  if (sp?.drawerDepth !== undefined && sp.drawerDepth > most)
    return `zásuvka hloubky ${sp.drawerDepth} mm se nevejde (nejvíc ${most} mm)`;
  return null;
}

/** Nejdelší výsuv, který se do hloubky korpusu vejde (po 50 mm). */
const maxRunner = ({ t, y0, D }: Ctx) =>
  Math.floor((D - t('back') - y0 - t('drawerFront') - 10) / RUNNER_STEP) * RUNNER_STEP;

/** Délka výsuvu přihrádky: zadaná (`drawerDepth`, kratší zásuvka kolem sifonu), jinak nejdelší. */
const runnerLength = (ctx: Ctx, sp: FrontCell) => Math.min(sp.drawerDepth ?? Infinity, maxRunner(ctx));

/**
 * Korpusy zásuvek ve světlosti přihrádky r (bočnice, dno, záda): každý ve výšce svého čela (fr = obrys
 * čela přihrádky), oříznutý světlostí přihrádky.
 */
export function drawerBoxes(ctx: Ctx, key: string, sp: FrontCell, r: GridRect, fr: GridRect): Gen[] {
  const { t } = ctx;
  const y0 = ctx.y0 + (overlayOf(sp) === 'inset' ? t('drawerFront') : 0);
  const tb = t('drawerBox');
  const wb = r.x1 - r.x0 - 2 * RUNNER;
  const L = runnerLength(ctx, sp);
  if (drawerBoxProblem(ctx, r)) return [];
  const x = r.x0 + RUNNER;
  return drawerSlots(sp, fr.z0, fr.z1)
    .map((s, i) => {
      const lo = Math.max(r.z0, s.z);
      const hi = Math.min(r.z1, s.z + s.h);
      const z = lo + BOX_BELOW;
      const hb = hi - lo - BOX_BELOW - BOX_ABOVE;
      if (hb < MIN_BOX) return [];
      const g = (part: string) => `drawer:${key}:${i}:${part}`;
      const name = (part: string) => `zásuvka ${i + 1} – ${part}`;
      const base = { role: 'drawerBox' as const, z, thickness: tb };
      const side = (part: string, at: number): Gen => ({
        ...base,
        name: name(part),
        gen: g(part),
        orientation: 'side',
        ...{ x: at, y: y0, length: L, width: hb },
      });
      return [
        side('bočnice levá', x),
        side('bočnice pravá', x + wb - tb),
        {
          ...base,
          name: name('dno'),
          gen: g('dno'),
          orientation: 'flat',
          ...{ x: x + tb, y: y0, length: wb - 2 * tb, width: L - tb },
        },
        {
          ...base,
          name: name('záda'),
          gen: g('záda'),
          orientation: 'front',
          ...{ x: x + tb, y: y0 + L - tb, z: z + tb, length: wb - 2 * tb, width: hb - tb },
        },
      ] as Gen[];
    })
    .flat();
}
