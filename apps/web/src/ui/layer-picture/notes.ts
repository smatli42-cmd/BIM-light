// Popis skladby v náhledu typu (maketa ostatních prvků, skl.mjs): praporek s čísly vrstev, řada kót tlouštěk,
// vlnovka přerušení a tlumené popisky okolí. Klíč vrstvy l1…ln je její pořadí ve výpisu (vně → uvnitř).
import { dim, f1, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { LayerView } from './rows.ts';
import { esc } from '../kit/svg-html.ts';

export interface FlagOptions {
  readonly x: number;
  readonly y: number;
  readonly dy: number;
  readonly w: number;
  /** Zlom vodicí čáry mezi poslední tečkou a praporkem. */
  readonly elbow?: readonly P2[];
  /** Kam až svislá čára praporku sahá. */
  readonly vy?: number;
}

const mid = 'dominant-baseline="central"';

/** Praporek: tečka v každé vrstvě, vodicí čára a řádky „1 Omítka 10“. */
export function flag(ls: readonly LayerView[], dots: readonly P2[], o: FlagOptions): string {
  const { x, y, dy, w } = o;
  const first: P2 = dots[0] ?? [x, y];
  const last: P2 = dots.at(-1) ?? [x, y];
  const yb = y + (ls.length - 1) * dy;
  const lead = path([first, last, ...(o.elbow ?? [])]);
  const rows = ls.map((l, i) => {
    const yy = f1(y + i * dy);
    const [cx, cy] = dots[i] ?? [x, y];
    return (
      `<g data-d="${esc(l.k)}"><circle class="fgd" cx="${f1(cx)}" cy="${f1(cy)}" r="2.3"/><g class="fgt" font-size="12">` +
      `<rect class="hit" x="${f1(x)}" y="${f1(y + (i - 0.5) * dy)}" width="${f1(w)}" height="${dy}"/>` +
      `<path class="fgl" d="M${f1(x)} ${yy}h7"/><text class="n" x="${f1(x + 12)}" y="${yy}" ${mid}>${l.no}</text>` +
      `<text x="${f1(x + 26)}" y="${yy}" ${mid}>${esc(cut(l.name, w - 72))}</text>` +
      `<text class="t" x="${f1(x + w)}" y="${yy}" text-anchor="end" ${mid}>${esc(l.text)}</text></g></g>`
    );
  });
  const stem = `M${f1(x)} ${f1(y)}V${f1(Math.max(yb, o.vy ?? yb))}`;
  return `<path class="fgl" d="${lead}${stem}"/>${rows.join('')}`;
}

/** Dlouhý název se zkrátí (písmo 12 px má v průměru 6,2 px na znak). */
export function cut(name: string, w: number): string {
  const n = Math.max(6, Math.floor(w / 6.2));
  return name.length > n ? `${name.slice(0, n - 1).trimEnd()}…` : name;
}

export interface ChainOptions {
  /** Poloha přímky kót napříč (px). */
  readonly at: number;
  readonly horiz: boolean;
  readonly side: 1 | -1;
  /** Užší vrstva než tohle má číslo vedle kóty. */
  readonly min: number;
}

/** Řada kót tlouštěk; úzké vrstvy mají číslo odskočené, sousední úzké střídavě. */
export function chain(ls: readonly LayerView[], stops: readonly number[], o: ChainOptions): string {
  const { at, horiz, side, min } = o;
  let flip = 0;
  let wasThin = false;
  return ls
    .map((l, i) => {
      const [a, b] = [stops[i] ?? 0, stops[i + 1] ?? 0];
      const thin = Math.abs(b - a) < min;
      flip = thin && wasThin ? flip + 1 : 0;
      wasThin = thin;
      const m = (a + b) / 2;
      const jump = flip % 2;
      if (horiz) {
        const place = thin ? { at: [m, at + side * (13 + 10 * jump)] as P2 } : { side: side * 9 };
        return dim([a, at], [b, at], l.text, { k: l.k, ...place });
      }
      const anchor = side < 0 ? 'end' : 'start';
      const place = thin ? { at: [at + side * (9 + 24 * jump), m] as P2, anchor } : { side: side * 9 };
      return dim([at, b], [at, a], l.text, { k: l.k, ...(place as { side: number }) });
    })
    .join('');
}

/** Vlnovka přerušení mezi dvěma body. */
export function wave(a: P2, b: P2): string {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 46));
  const u: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
  const l = Math.hypot(...u) || 1;
  const v: P2 = [(-u[1] / l) * 4, (u[0] / l) * 4];
  const d = Array.from({ length: n }, (_, i) => {
    const s = i % 2 ? -1 : 1;
    return `q${f1(u[0] / 2 + v[0] * s)} ${f1(u[1] / 2 + v[1] * s)} ${f1(u[0])} ${f1(u[1])}`;
  });
  return `<path class="brl" d="M${f1(a[0])} ${f1(a[1])}${d.join('')}"/>`;
}

/** Konec přerušeného dílu: překrytí papírem a vlnovka. `out` = kterým směrem leží zakrytá část. */
export function breakEdge(a: P2, b: P2, out: P2): string {
  const c = (p: P2): P2 => [p[0] + out[0], p[1] + out[1]];
  return `<path class="pap" d="${path([a, b, c(b), c(a)])}Z"/>${wave(a, b)}`;
}

/** Tlumený popisek okolí. */
export const note = (p: P2, t: string, anchor: 'start' | 'middle' | 'end' = 'middle'): string =>
  `<text class="lb mu bg" font-size="10.5" x="${f1(p[0])}" y="${f1(p[1])}" text-anchor="${anchor}" ${mid}>${esc(t)}</text>`;
