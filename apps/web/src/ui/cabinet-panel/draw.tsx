// Kreslicí základ obrázků panelu skříně (schválená maketa var. A, draw.js): obdélník, čára, kóta se šikmými
// zářezy a plátno obrázku. Souřadnice jsou body makety (12 = 1 rem), obrázek proto roste s velikostí
// rozhraní. Barvy a tloušťky čar drží třídy `d-…` ve styles/cabinet-pics.css, ne tento soubor.
import { groupThousands } from '@bim-light/core';
import type { ComponentChildren } from 'preact';

/** Kolik bodů obrázku je 1 rem (velikost Střední). */
const PT = 12;
const n1 = (v: number) => Math.round(v * 10) / 10;

/** Číslo kóty s mezerou po tisících jako na výkrese („2 300“). */
export const dimNum = (n: number) => groupThousands(String(n)).replace(/ /g, '\u00a0');
const dimText = (t: ComponentChildren) => (typeof t === 'number' ? dimNum(t) : t);

/** Obdélník v bodech obrázku (y dolů). */
export interface Px {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Plátno obrázku; `label` = popis pro čtečku, bez něj je obrázek jen doprovod názvu. */
export function Pic(p: {
  w: number;
  h: number;
  label?: string;
  class?: string;
  children: ComponentChildren;
}) {
  const a11y = p.label ? { role: 'img' as const, 'aria-label': p.label } : { 'aria-hidden': true as const };
  return (
    <svg
      class={`cp-dr${p.class ? ` ${p.class}` : ''}`}
      viewBox={`0 0 ${p.w} ${p.h}`}
      width={`${n1(p.w) / PT}rem`}
      height={`${n1(p.h) / PT}rem`}
      {...a11y}
    >
      {p.children}
    </svg>
  );
}

export const R = ({ x, y, w, h, c }: Px & { c: string }) => (
  <rect x={n1(x)} y={n1(y)} width={n1(Math.max(0, w))} height={n1(Math.max(0, h))} class={c} />
);

export const L = (p: { x1: number; y1: number; x2: number; y2: number; c: string }) => (
  <line x1={n1(p.x1)} y1={n1(p.y1)} x2={n1(p.x2)} y2={n1(p.y2)} class={p.c} />
);

/** Čára podlahy přes celou šířku obrázku. */
export const Floor = ({ w, y }: { w: number; y: number }) => <L x1={0} y1={y} x2={w} y2={y} c="d-flr" />;

/** Text kóty v bodech obrázku (zvětší se s ním, proto ne proměnná písma rozhraní). */
export const Txt = (p: { x: number; y: number; c: string; end?: boolean; children: ComponentChildren }) => (
  <text x={n1(p.x)} y={n1(p.y)} class={`d-dt ${p.c}`} font-size={11.5} text-anchor={p.end ? 'end' : 'middle'}>
    {p.children}
  </text>
);

interface DimProps {
  /** Konce kótované délky. */
  a: number;
  b: number;
  /** Poloha kótovací čáry. */
  at: number;
  /** Odkud vedou vynášecí čáry; chybí = bez nich. */
  from?: number;
  text?: ComponentChildren;
  /** Třída kóty (d-W, d-H…): pole, do kterého se píše, svoji kótu zesílí. */
  c: string;
}

/** Vodorovná kóta: čára, vynášecí čáry, šikmé zářezy. */
export function DimH({ a, b, at, from, text, c }: DimProps) {
  const dim = `d-dim ${c}`;
  return (
    <>
      {from !== undefined && [a, b].map((x) => <L key={x} x1={x} y1={from} x2={x} y2={at + 3} c="d-dimx" />)}
      <L x1={a - 3} y1={at} x2={b + 3} y2={at} c={dim} />
      {[a, b].map((x) => (
        <L key={x} x1={x - 3} y1={at + 3} x2={x + 3} y2={at - 3} c={dim} />
      ))}
      {text !== undefined && (
        <Txt x={(a + b) / 2} y={at + 13} c={c}>
          {dimText(text)}
        </Txt>
      )}
    </>
  );
}

/** Svislá kóta (číslo vlevo od čáry). */
export function DimV({ a, b, at, from, text, c }: DimProps) {
  const dim = `d-dim ${c}`;
  return (
    <>
      {from !== undefined && [a, b].map((y) => <L key={y} x1={from} y1={y} x2={at - 3} y2={y} c="d-dimx" />)}
      <L x1={at} y1={a - 3} x2={at} y2={b + 3} c={dim} />
      {[a, b].map((y) => (
        <L key={y} x1={at - 3} y1={y + 3} x2={at + 3} y2={y - 3} c={dim} />
      ))}
      {text !== undefined && (
        <Txt x={at - 5} y={(a + b) / 2 + 4} c={c} end>
          {dimText(text)}
        </Txt>
      )}
    </>
  );
}
