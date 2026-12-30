// Vykreslení těles do SVG (maketa panelu trámů, část 3 a 7): rovnoběžné promítání, viditelné stěny se rozdělí
// na kousky a seřadí podle hloubky (malířův algoritmus), hrany jen na obrysu stěny. Barvy dávají třídy tónů
// (styles/field-picture.css) z proměnných motivu, SVG je proto stejné pro světlý i tmavý motiv.
import { keyed } from './drawing.ts';
import {
  add,
  cross,
  dot,
  edgesOf,
  len,
  mul,
  norm,
  rem,
  sub,
  type Face,
  type P2,
  type P3,
  type Solid,
} from './solids.ts';
import { esc } from '../kit/svg-html.ts';

export interface View {
  /** Azimut pozorovatele (° od +x k +y) a jeho výška (°). */
  readonly az: number;
  readonly el: number;
}

interface Camera {
  readonly v: P3;
  readonly r: P3;
  readonly p: (q: P3) => P2;
}

/** Směr k pozorovateli. */
export const toward = (view: View): P3 => camera(view).v;

function camera({ az, el }: View): Camera {
  const [a, e] = [(az * Math.PI) / 180, (el * Math.PI) / 180];
  const v: P3 = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
  const r: P3 = [-Math.sin(a), Math.cos(a), 0];
  const u: P3 = [-Math.cos(a) * Math.sin(e), -Math.sin(a) * Math.sin(e), Math.cos(e)];
  return { v, r, p: (q) => [dot(q, r), -dot(q, u)] };
}

/** Část mnohoúhelníku v polorovině dot(p, n) ≤ d (`below`), nebo ≥ d. */
function clip(poly: readonly P3[], n: P3, d: number, below: boolean): P3[] {
  const inside = (p: P3) => (below ? dot(p, n) <= d + 1e-7 : dot(p, n) >= d - 1e-7);
  return edgesOf(poly).flatMap(([a, b]) => {
    const out: P3[] = inside(a) ? [a] : [];
    if (inside(a) !== inside(b)) {
      const [da, db] = [dot(a, n) - d, dot(b, n) - d];
      out.push(add(a, mul(sub(b, a), da / (da - db))));
    }
    return out;
  });
}

/** Rozdělí stěnu na pruhy kolmé ke směru `e`, nejvýš `step` široké. */
function slices(poly: readonly P3[], e: P3, step: number): (readonly P3[])[] {
  const vals = poly.map((p) => dot(p, e));
  const [lo, hi] = [Math.min(...vals), Math.max(...vals)];
  const k = Math.max(1, Math.ceil((hi - lo) / step - 0.01));
  if (k === 1) return [poly];
  const at = (i: number) => lo + ((hi - lo) * i) / k;
  return Array.from({ length: k }, (_, i) => clip(clip(poly, e, at(i), false), e, at(i + 1), true)).filter(
    (q) => q.length >= 3,
  );
}

function onSegment(m: P3, a: P3, b: P3): boolean {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(m, a), ab) / (dot(ab, ab) || 1)));
  return len(sub(m, add(a, mul(ab, t)))) < 0.5;
}

interface Piece {
  readonly q: readonly P3[];
  readonly edges: readonly (readonly [P3, P3])[];
  readonly depth: number;
  readonly cls: string;
  readonly line: string;
  readonly solid: number;
  readonly k: string | undefined;
}

/** Kousky jedné viditelné stěny. */
function facePieces(s: Solid, f: Face, cam: Camera, step: number, solid: number): Piece[] {
  const longest = edgesOf(f.pts).reduce<P3>(
    (best, [a, b]) => {
      const d = sub(b, a);
      return len(d) > len(best) ? d : best;
    },
    [0, 0, 0],
  );
  const e1 = norm(longest);
  const e2 = norm(cross(f.n, e1));
  const tone = f.n[2] > 0.6 ? 1 : dot(f.n, cam.r) < -0.05 ? 2 : 3;
  const outline = f.lines ?? edgesOf(f.pts);
  return slices(f.pts, e1, step)
    .flatMap((a) => slices(a, e2, step))
    .map((q) => ({
      q,
      edges:
        step === Infinity
          ? outline
          : edgesOf(q).filter(([a, b]) => {
              const m = mul(add(a, b), 0.5);
              return outline.some(([x, y]) => onSegment(m, x, y));
            }),
      depth: dot(mul(q.reduce(add), 1 / q.length), cam.v) + (s.bias ?? 0),
      cls: `${s.g}${s.hatch && f.cap ? 'x' : tone}`,
      line: `l${s.g}`,
      solid,
      k: s.k,
    }));
}

export interface RenderOptions extends View {
  readonly w: number;
  readonly h: number;
  /** Okraj v px obrázku: všude stejný, nebo [nahoře, vpravo, dole, vlevo]. */
  readonly pad?: number | readonly [number, number, number, number];
  /** Největší kousek stěny při řazení (mm). */
  readonly step?: number;
  /** Tělesa už jdou odzadu dopředu (box-order.ts) – stěny se nedělí a neřadí. */
  readonly ordered?: boolean;
  /** Třída navíc (sm = dlaždice s tenčími čarami). */
  readonly cls?: string;
  /** Popis pro čtečku; bez něj je obrázek jen ozdobou (dlaždice s názvem). */
  readonly label?: string;
  /** Kresba navrch (čísla kliků); dostane promítnutí bodu do px obrázku. */
  readonly over?: (at: (q: P3) => P2) => string;
}

const f1 = (n: number) => String(Math.round(n * 10) / 10);

/** Promítnutí, které scénu vystředí do obrázku. */
function fit(scene: readonly Solid[], cam: Camera, o: RenderOptions): (q: P3) => P2 {
  const all = scene.flatMap((s) => s.faces.flatMap((f) => f.pts.map(cam.p)));
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = o.pad ?? 8;
  const [top, right, bottom, left] = typeof pad === 'number' ? [pad, pad, pad, pad] : pad;
  const k = Math.min((o.w - left - right) / (x1 - x0 || 1), (o.h - top - bottom) / (y1 - y0 || 1));
  const [cx, cy] = [(left + o.w - right) / 2, (top + o.h - bottom) / 2];
  return (q) => {
    const p = cam.p(q);
    return [cx + (p[0] - (x0 + x1) / 2) * k, cy + (p[1] - (y0 + y1) / 2) * k];
  };
}

/** Kousky stejného tělesa a tónu za sebou jdou do jedné cesty (menší SVG). */
function draw(pieces: readonly Piece[], at: (q: P3) => P2): string {
  const pt = (q: P3) => at(q).map(f1).join(' ');
  const runs: { p: Piece; fill: string; line: string }[] = [];
  for (const p of pieces) {
    let run = runs[runs.length - 1];
    if (!run || run.p.solid !== p.solid || run.p.cls !== p.cls) runs.push((run = { p, fill: '', line: '' }));
    run.fill += `M${p.q.map(pt).join('L')}Z`;
    for (const [a, b] of p.edges) run.line += `M${pt(a)}L${pt(b)}`;
  }
  return runs
    .map((r) => {
      const line = r.line ? `<path class="${r.p.line}"${keyed(r.p.k)} d="${r.line}"/>` : '';
      return `<path class="${r.p.cls}"${keyed(r.p.k)} d="${r.fill}"/>${line}`;
    })
    .join('');
}

let hatchId = 0;

/** Šrafa řezaného zdiva: vzor s vlastním id (na stránce je obrázků víc). */
function withHatch(body: string): string {
  if (!/class="[wc]x"/.test(body)) return body;
  const id = `fp-hatch-${++hatchId}`;
  const defs =
    `<defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    '<rect class="hb" width="5" height="5"/><path class="hl" d="M0 0v5"/></pattern></defs>';
  return defs + body.replace(/class="([wc])x"/g, `class="$1x" fill="url(#${id})"`);
}

/** Vykreslí scénu do SVG. */
export function renderSolids(scene: readonly Solid[], o: RenderOptions): string {
  const cam = camera(o);
  const step = o.ordered ? Infinity : (o.step ?? 320);
  const pieces = scene.flatMap((s, i) =>
    s.faces.filter((f) => dot(f.n, cam.v) > 1e-6).flatMap((f) => facePieces(s, f, cam, step, i)),
  );
  if (!o.ordered) pieces.sort((a, b) => a.depth - b.depth);
  const at = fit(scene, cam, o);
  const body = withHatch(draw(pieces, at)) + (o.over?.(at) ?? '');
  const size = `width="${rem(o.w)}" height="${rem(o.h)}" viewBox="0 0 ${o.w} ${o.h}"`;
  const aria = o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true"';
  return `<svg class="fp-pic ${o.cls ?? ''}" ${size} ${aria}>${body}</svg>`;
}
