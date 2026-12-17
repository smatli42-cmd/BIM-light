// Obrázky celé skříně v panelu (schválená maketa var. A): pohled zepředu s výběrem přihrádky, šikmý pohled
// se třemi kótami (Rozměry) a skříň mezi stěnami a stropem (Dolištování). Vše z rozměrů a dílců jádra.
import type { Cabinet, Model } from '@bim-light/core';
import { DimH, DimV, Floor, L, Pic, R, Txt } from './draw.tsx';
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

const AXON_PAD = [10, 34, 24, 44] as const;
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

/** Rozměry: šikmý pohled se třemi kótami najednou. */
export function AxonPic(p: PicProps) {
  const { w, h } = p;
  const { e, body, x0, x1, y0, yt, dx, dy, xl } = axon(p, AXON_PAD);
  const dim = (a: number, b: number, c1: number, d: number) => (
    <L x1={a} y1={b} x2={c1} y2={d} c="d-dim d-D" />
  );
  return (
    <Pic w={w} h={h} label={`Skříň ${e.w} × ${e.h} × ${e.d} mm`}>
      <Floor w={w} y={y0} />
      {body}
      <DimH a={x0} b={x1} at={y0 + 9} from={y0} text={e.w} c="d-W" />
      <DimV a={yt} b={y0} at={xl - 10} from={xl - 1} text={e.h} c="d-H" />
      {dim(x1 + 7, y0 + 2, x1 + 7 + dx, y0 - dy + 2)}
      {dim(x1 + 7, y0 - 2, x1 + 7, y0 + 6)}
      {dim(x1 + 7 + dx, y0 - dy - 2, x1 + 7 + dx, y0 - dy + 6)}
      <Txt x={x1 + 13 + dx / 2} y={y0 + 15} c="d-D">
        {e.d}
      </Txt>
    </Pic>
  );
}

/** Šířka stěny a výška stropu v obrázku dolištování. */
const WALL = 12;
const CEIL = 10;

/** Dolištování: skříň mezi stěnou, stropem a vedlejší skříní; lišty modře. */
export function FillersPic({ m, c, w, h }: PicProps) {
  const e = cabinetElevation(m, c);
  const { left = 0, right = 0, top = 0 } = c.corpus?.fillers ?? {};
  const k = Math.min((w - 42) / e.w, (h - 30) / e.h);
  const px = (v: number) => (v ? Math.max(v * k, 5) : 0);
  const [l, r, t] = [px(left), px(right), px(top)];
  const cw = w - 2 * WALL - l - r;
  const [x, yt, y0] = [WALL + l, CEIL + t, h - 6];
  return (
    <Pic w={w} h={h} label="Lišty mezi skříní, stěnami a stropem">
      <R x={0} y={0} w={WALL} h={h} c="d-wall" />
      <R x={w - WALL} y={0} w={WALL} h={h} c="d-wall" />
      <R x={0} y={0} w={w} h={CEIL} c="d-wall" />
      <path class="d-walll" d={`M${WALL} ${h}V${CEIL}H${w - WALL}V${h}`} />
      <R x={x} y={yt} w={cw} h={y0 - yt} c="d-out" />
      <L x1={x + cw / 2} y1={yt} x2={x + cw / 2} y2={y0 - 8} c="d-th" />
      <L x1={x} y1={y0 - 8} x2={x + cw} y2={y0 - 8} c="d-th" />
      {l > 0 && <R x={WALL} y={CEIL} w={l} h={y0 - CEIL} c="d-hl" />}
      {r > 0 && <R x={x + cw} y={CEIL} w={r} h={y0 - CEIL} c="d-hl" />}
      {t > 0 && <R x={x} y={CEIL} w={cw} h={t} c="d-hl" />}
      <Floor w={w} y={y0} />
    </Pic>
  );
}
