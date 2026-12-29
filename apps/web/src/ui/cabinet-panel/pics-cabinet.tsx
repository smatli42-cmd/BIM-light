// Obrázky celé skříně v panelu: pohled zepředu s výběrem přihrádky. Vše z rozměrů
// a dílců jádra.
import type { Cabinet, Model } from '@bim-light/core';
import { Floor, Pic } from './draw.tsx';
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
