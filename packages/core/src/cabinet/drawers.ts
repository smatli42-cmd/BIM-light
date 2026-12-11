// Zásuvky přihrádky (připomínka uživatele 2026-12-11 / 5): obsah přihrádky „zásuvky × n“. Zásuvka = čelo
// (role čelo zásuvky) + zjednodušený korpus zásuvky (bočnice, dno, záda; role korpus zásuvky) na výsuvu.
// Čela si dělí obrys čela přihrádky se spárou jako dvířka; korpusy stojí ve světlosti přihrádky.
import type { GridRect } from '../panel-grid/types.ts';
import { DOOR_GAP, type Ctx } from './corpus.ts';
import { frontY, overlayOf } from './fronts.ts';
import type { Gen } from './spaces.ts';
import type { CabinetSpace } from './types.ts';

/** Vůle výsuvu na každé straně korpusu zásuvky (mm, běžné kuličkové / skryté výsuvy). */
export const RUNNER = 13;
/** Délky výsuvů jdou po 50 mm; nejkratší výsuv. */
const RUNNER_STEP = 50;
const MIN_RUNNER = 250;
/** Odstup korpusu zásuvky od dna a od vrchu její části přihrádky. */
const BOX_BELOW = 10;
const BOX_ABOVE = 30;
/** Nejnižší korpus zásuvky; nižší se nevyrobí (zůstane jen čelo). */
const MIN_BOX = 50;

export const drawerCount = (sp: CabinetSpace) => sp.drawers ?? 3;

/** Čela zásuvek odspodu nahoru, mezi nimi spára jako mezi dvířky. */
export function drawerFronts(ctx: Ctx, gen: (i: number) => string, sp: CabinetSpace, fr: GridRect): Gen[] {
  const n = drawerCount(sp);
  const h = (fr.z1 - fr.z0 - (n - 1) * DOOR_GAP) / n;
  const tf = ctx.t('drawerFront');
  return Array.from({ length: n }, (_, i) => ({
    role: 'drawerFront' as const,
    name: `čelo zásuvky ${i + 1}`,
    gen: gen(i),
    orientation: 'front' as const,
    x: fr.x0,
    y: frontY(ctx, sp, tf),
    overlay: overlayOf(sp),
    z: fr.z0 + i * (h + DOOR_GAP),
    length: fr.x1 - fr.x0,
    width: h,
    thickness: tf,
  }));
}

/** Korpusy zásuvek ve světlosti přihrádky r (bočnice, dno, záda). */
export function drawerBoxes(ctx: Ctx, key: string, sp: CabinetSpace, r: GridRect): Gen[] {
  const { t, D } = ctx;
  const y0 = ctx.y0 + (overlayOf(sp) === 'inset' ? t('drawerFront') : 0);
  const n = drawerCount(sp);
  const tb = t('drawerBox');
  const slot = (r.z1 - r.z0) / n;
  const hb = slot - BOX_BELOW - BOX_ABOVE;
  const wb = r.x1 - r.x0 - 2 * RUNNER;
  const L = Math.floor((D - t('back') - y0 - 10) / RUNNER_STEP) * RUNNER_STEP;
  if (hb < MIN_BOX || wb < 2 * tb + 50 || L < MIN_RUNNER) return [];
  const x = r.x0 + RUNNER;
  return Array.from({ length: n }, (_, i) => {
    const z = r.z0 + i * slot + BOX_BELOW;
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
  }).flat();
}
