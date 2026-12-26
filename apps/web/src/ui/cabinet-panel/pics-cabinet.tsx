// Obrázky celé skříně v panelu: pohled zepředu s výběrem přihrádky a šikmý pohled se třemi kótami. Vše
// z rozměrů a dílců jádra.
import type { Cabinet, Model } from '@bim-light/core';
import { Floor, Pic, R } from './draw.tsx';
import { ElevationBody, fitElevation } from './elevation-pic.tsx';
import { cabinetElevation } from './elevation.ts';

interface PicProps {
  m: Model;
  c: Cabinet;
  /** Šířka a výška obrázku v bodech (12 = 1 rem). */
  w: number;
  h: number;
}

const ELEV_PAD = [10, 12, 12, 12];

/** Skříň zepředu: `in` bez dvířek (Vnitřek), `front` s čely (Čela); klik vybere přihrádku. */
export function ElevationPic(p: PicProps & { mode: 'in' | 'front'; sel: number; pick: (i: number) => void }) {
  const e = cabinetElevation(p.m, p.c);
  const at = fitElevation(e, p.w, p.h, ELEV_PAD);
  return (
    <Pic w={p.w} h={p.h} label={p.mode === 'in' ? 'Skříň bez dvířek' : 'Skříň zepředu'}>
      <Floor w={p.w} y={at.y} />
      <ElevationBody e={e} at={at} mode={p.mode} sel={p.sel} hl mark pick={p.pick} />
    </Pic>
  );
}
/** Šikmý pohled: hloubka jde doprava a nahoru, zkrácená. */
const SKEW = [0.42, 0.26] as const;
const MIN_FILLER = 3;

/** Skříň v šikmém pohledu a jak leží v obrázku; `pad` = okraje [nahoře, vpravo, dole, vlevo]. */
function axon({ m, c, w, h }: PicProps, [pt = 0, pr = 0, pb = 0, pl = 0]: readonly number[]) {
  const e = cabinetElevation(m, c);
  const { left = 0, right = 0, top = 0 } = c.corpus?.fillers ?? {};
  const [ex, ez] = [e.d * SKEW[0], e.d * SKEW[1]];
  const all = e.w + ex + left + right;
  const k = Math.min((w - pr - pl) / all, (h - pt - pb) / (e.h + ez + top));
  const x0 = pl + (w - pr - pl - all * k) / 2 + left * k;
  const y0 = h - pb;
  const [x1, yt, dx, dy] = [x0 + e.w * k, y0 - e.h * k, ex * k, ez * k];
  const ft = Math.max(top * k, MIN_FILLER);
  const strip = (x: number, v: number) => (
    <R x={x} y={yt - top * k} w={Math.max(v * k, MIN_FILLER)} h={y0 - yt + top * k} c="d-bd" />
  );
  const body = (
    <>
      <path class="d-top" d={`M${x0} ${yt}l${dx} ${-dy}H${x1 + dx}L${x1} ${yt}Z`} />
      <path class="d-side" d={`M${x1} ${yt}l${dx} ${-dy}V${y0 - dy}L${x1} ${y0}Z`} />
      <ElevationBody e={e} at={{ x: x0, y: y0, k }} mode="front" />
      {left > 0 && strip(x0 - Math.max(left * k, MIN_FILLER), left)}
      {right > 0 && strip(x1, right)}
      {top > 0 && <R x={x0} y={yt - ft} w={x1 - x0} h={ft} c="d-bd" />}
    </>
  );
  return { e, body, x0, x1, y0, yt, dx, dy, xl: x0 - left * k };
}

const THUMB_PAD = [8, 10, 10, 10];

/** Malý pohled 3D editoru skříně: šikmý pohled bez kót. */
export function AxonBody(p: PicProps) {
  const { body, y0 } = axon(p, THUMB_PAD);
  return (
    <>
      <Floor w={p.w} y={y0} />
      {body}
    </>
  );
}
