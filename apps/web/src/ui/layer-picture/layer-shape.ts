// Vrstva v náhledu typu: plochy z jádra (type-cut) převedené na px, podklad podle funkce (jádro tmavší), šrafa
// materiálu, obrys a zvýraznění. Tenká vrstva (fólie, hydroizolace) je silná čára. Modře typ, šedě okolí.
import {
  bandCurves,
  type BandFrame,
  type Model,
  type TypeCut,
  type TypeCutPart,
  type Vec2,
} from '@bim-light/core';
import { f1, keyed, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { Mapper } from '../window-picture/base.ts';
import { hatchPatterns, isBand } from './hatch-svg.ts';

/** Jeden obrázek: projekt (materiály, šrafy) a vzory, které obrázek potřebuje. */
export class Ink {
  private readonly made = new Map<string, { defs: string; ids: string[] }>();
  private clips = '';
  private count = 0;
  private env: Model['materials'] = {};
  constructor(
    readonly m: Model,
    readonly id: string,
  ) {}

  /** Řez z jádra: přidá materiály okolí náhledu, které projekt nemá. */
  of<T extends TypeCut>(cut: T): T {
    this.env = cut.materials;
    return cut;
  }

  hatchOf(materialId: string) {
    return this.m.display.hatches[(this.m.materials[materialId] ?? this.env[materialId])?.hatchId ?? ''];
  }

  /** Jména vzorů šrafy materiálu; okolí má šrafu šedou. */
  patterns(materialId: string, env = false): readonly string[] {
    const h = this.hatchOf(materialId);
    if (!h || h.solid) return [];
    const key = `${h.id}${env ? ' e' : ''}`;
    let p = this.made.get(key);
    if (!p) {
      p = hatchPatterns(h, `${this.id}h${this.made.size}`);
      if (env) p = { ...p, defs: p.defs.replace(/class="(h[sd])"/g, 'class="$1 e"') };
      this.made.set(key, p);
    }
    return p.ids;
  }

  clip(d: string): string {
    const id = `${this.id}c${++this.count}`;
    this.clips += `<clipPath id="${id}"><path clip-rule="evenodd" d="${d}"/></clipPath>`;
    return id;
  }

  defs(): string {
    return `<defs>${[...this.made.values()].map((p) => p.defs).join('')}${this.clips}</defs>`;
  }
}

/** Pás vrstvy v px: osa líce A a (i proměnná) vzdálenost líce B. */
function bandPx(b: BandFrame, map: Mapper): BandFrame {
  const [s, e] = [b.path.start, b.path.end];
  const l = Math.hypot(e.x - s.x, e.y - s.y) || 1;
  const n = { x: -(e.y - s.y) / l, y: (e.x - s.x) / l };
  const at = (p: Vec2, o: number): Vec2 => {
    const [x, y] = map(p.x + n.x * o, p.y + n.y * o);
    return { x, y };
  };
  const end = b.end ?? b;
  const [a0, b0, a1, b1] = [at(s, b.sideA), at(s, b.sideB), at(e, end.sideA), at(e, end.sideB)];
  const [dx, dy] = [a1.x - a0.x, a1.y - a0.y];
  const L = Math.hypot(dx, dy) || 1;
  const off = (p: Vec2, o: Vec2) => (-(p.x - o.x) * dy + (p.y - o.y) * dx) / L;
  const ends = [off(b0, a0), off(b1, a1)] as const;
  return {
    path: { kind: 'line', start: a0, end: a1 },
    sideA: 0,
    sideB: ends[0],
    extend: Math.min(b.extend, 400) * (L / l),
    ...(Math.abs(ends[0] - ends[1]) > 0.01 ? { end: { sideA: 0, sideB: ends[1] } } : {}),
  };
}

const ringsD = (p: TypeCutPart, map: Mapper): string =>
  p.shapes
    .flatMap((s) => [s.outer, ...s.holes])
    .map((r) => `${path(r.map((q): P2 => map(q.x, q.y)))}Z`)
    .join('');

function bandPath(ink: Ink, part: TypeCutPart, frame: BandFrame, d: string, cls: string): string {
  const h = ink.hatchOf(part.materialId);
  if (!h || !isBand(h)) return '';
  const curves = h.families.flatMap((f) => (f.kind === 'band' ? bandCurves(f, frame) : []));
  // Každý druhý bod: křivka je v px a zůstane hladká.
  const c = curves.map((pts) => path(pts.filter((_, i) => i % 2 === 0).map((q): P2 => [q.x, q.y]))).join('');
  return c && `<g clip-path="url(#${ink.clip(d)})"><path class="${cls}" d="${c}"/></g>`;
}

/** Tenčí vrstva (px) se kreslí jako silná čára. */
const THIN = 2.4;
/** Šrafa přes šířku má smysl od téhle šířky (px). */
const BAND_MIN = 5;

export interface LayerOptions {
  readonly k?: string;
  readonly env?: boolean;
}

/** Vrstva se šrafou; `k` = klíče (data-d). */
export function layerShape(ink: Ink, part: TypeCutPart, map: Mapper, o: LayerOptions = {}): string {
  const d = ringsD(part, map);
  if (!d) return '';
  const frame = bandPx(part.band, map);
  const t = Math.max(Math.abs(frame.sideB), Math.abs(frame.end?.sideB ?? 0));
  const env = o.env ? ' e' : '';
  let g: string;
  if (t < THIN || ink.hatchOf(part.materialId)?.solid)
    g = `<path class="mem${env}" style="stroke-width:${f1(Math.max(0.6, 2 - t))}" d="${d}"/>`;
  else {
    const bg = o.env ? 'be' : part.fn === 'core' ? 'bc' : 'bf';
    const fills = ink
      .patterns(part.materialId, o.env)
      .map((id) => `<path style="fill:url(#${id})" d="${d}"/>`);
    g =
      `<path class="${bg}" d="${d}"/>${fills.join('')}` +
      (t > BAND_MIN ? bandPath(ink, part, frame, d, `hs${env}`) : '') +
      `<path class="${o.env ? 'en0' : 'll'}" d="${d}"/>`;
  }
  if (!o.k) return `<g>${g}</g>`;
  return `<g${keyed(o.k)}>${g}<path class="hz" d="${d}"/>${t < 7 ? `<path class="hit" d="${d}"/>` : ''}</g>`;
}

/** Obrys celého typu silnou čarou: plochy se podloží o kousek širším obrysem, vrstvy ho uvnitř překryjí. */
export const typeOutline = (parts: readonly TypeCutPart[], map: Mapper): string =>
  `<path class="lo" d="${parts.map((p) => ringsD(p, map)).join('')}"/>`;
