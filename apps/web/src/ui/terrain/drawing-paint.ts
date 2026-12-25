// Kresba výkresu od geodeta v průvodci (maketa DX1–DX3): body, texty a čáry, a barevně co s čím program spojil.
// Podklad je vždy bílý jako papír, barvy jsou proměnné --survey-*.
import type { DrawingContent, DrawText, SurveyPoint, SurveyResult, Vec2 } from '@bim-light/core';

export interface DrawingLook {
  /** px na metr a střed obrazu v souřadnicích výkresu. */
  readonly k: number;
  readonly c: Vec2;
  readonly w: number;
  readonly h: number;
}
export interface DrawingShow {
  readonly links: boolean;
  /** Kresba jako podklad pro terénní hrany: čáry šedě, bez textů. */
  readonly edges: boolean;
  /** Bod výkresu v modrém kruhu. */
  readonly focus: Vec2 | null;
  /** Vybraný bod kresby při ručním spojování. */
  readonly joining: number | null;
}
export type Colours = Readonly<
  Record<'wide' | 'ink' | 'muted' | 'ok' | 'moved' | 'unsure' | 'bad' | 'paper', string>
>;

export function coloursOf(el: Element): Colours {
  const css = getComputedStyle(el);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return { wide: v('--survey-wide'), ink: v('--map-ink'), muted: v('--survey-muted'), ok: v('--survey-ok'), moved: v('--survey-moved'), unsure: v('--survey-unsure'), bad: v('--survey-bad'), paper: v('--map-paper') }; // prettier-ignore
}

export const toPx = (l: DrawingLook, p: Vec2) =>
  [(p.x - l.c.x) * l.k + l.w / 2, l.h / 2 - (p.y - l.c.y) * l.k] as const;

export const FONT_SCALE = 1.18;
const ALIGN = { left: 0, center: -0.5, right: -1 } as const;
/** Šířka číslice v násobku velikosti písma. */
const DIGIT = 0.55;

/** Obdélník textu v px: levý okraj, střed výšky, šířka a výška. */
export function textBox(l: DrawingLook, t: DrawText) {
  const [x, y] = toPx(l, t);
  const size = t.h * l.k * FONT_SCALE;
  const w = t.text.length * size * DIGIT;
  return { x: x + ALIGN[t.align] * w, y, w, size };
}

const colourOf = (c: Colours, p: SurveyPoint | undefined) => {
  if (!p || p.state === 'excluded') return c.muted;
  if (p.state !== 'waiting') return c.ok;
  if (p.issue === 'moved') return c.moved;
  return p.issue === 'two' || p.issue === 'orphan' ? c.unsure : c.bad;
};

class Painter {
  constructor(
    private readonly x: CanvasRenderingContext2D,
    private readonly l: DrawingLook,
    private readonly c: Colours,
    private readonly d: DrawingContent,
  ) {}

  seen([x, y]: readonly [number, number], m = 80) {
    return x > -m && x < this.l.w + m && y > -m && y < this.l.h + m;
  }

  lines(dim: boolean) {
    const { x, l, c } = this;
    x.lineWidth = 1.3;
    x.strokeStyle = dim ? c.wide : c.ink;
    x.beginPath();
    for (const line of this.d.lines)
      line.points.forEach((p, i) => (i ? x.lineTo(...toPx(l, p)) : x.moveTo(...toPx(l, p))));
    x.stroke();
  }

  texts(heights: (row: string) => boolean) {
    const { x, l, c } = this;
    x.textBaseline = 'middle';
    for (const t of this.d.texts) {
      const at = toPx(l, t);
      const size = t.h * l.k * FONT_SCALE;
      if (size < 4 || !this.seen(at, 200)) continue;
      x.save();
      x.translate(...at);
      if (t.deg) x.rotate((-t.deg * Math.PI) / 180);
      x.font = `${size.toFixed(1)}px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`;
      x.textAlign = t.align;
      x.fillStyle = heights(t.row) ? c.ink : c.muted;
      x.fillText(t.text, 0, 0);
      x.restore();
    }
  }

  marks(points: ReadonlySet<string>) {
    const { x, l, c } = this;
    x.lineWidth = 1.3;
    x.strokeStyle = c.ink;
    x.beginPath();
    for (const m of this.d.marks) {
      const [px, py] = toPx(l, m);
      if (!points.has(m.row) || !this.seen([px, py])) continue;
      x.moveTo(px - 4, py - 4);
      x.lineTo(px + 4, py + 4);
      x.moveTo(px - 4, py + 4);
      x.lineTo(px + 4, py - 4);
    }
    x.stroke();
  }

  ring(p: Vec2, r: number, colour: string, width = 2) {
    const { x } = this;
    x.beginPath();
    x.arc(...toPx(this.l, p), r, 0, 7);
    x.lineWidth = width;
    x.strokeStyle = colour;
    x.stroke();
  }

  frame(t: DrawText, colour: string, dashed: boolean) {
    const { x } = this;
    const b = textBox(this.l, t);
    x.save();
    x.translate(...toPx(this.l, t));
    if (t.deg) x.rotate((-t.deg * Math.PI) / 180);
    x.translate(...(toPx(this.l, t).map((v) => -v) as [number, number]));
    x.setLineDash(dashed ? [4, 3] : []);
    x.lineWidth = 1.7;
    x.strokeStyle = colour;
    x.beginPath();
    x.roundRect(b.x - 3, b.y - b.size * 0.55, b.w + 6, b.size * 1.1, 3);
    x.stroke();
    x.restore();
  }

  link(from: Vec2, t: DrawText, colour: string, how: 'plain' | 'ask' | 'moved') {
    const { x } = this;
    const b = textBox(this.l, t);
    x.setLineDash(how === 'moved' ? [5, 3] : []);
    x.lineWidth = how === 'plain' ? 1.6 : 2;
    x.strokeStyle = colour;
    x.beginPath();
    x.moveTo(...toPx(this.l, from));
    x.lineTo(b.x, b.y);
    x.stroke();
    x.setLineDash([]);
  }

  pairs(r: SurveyResult) {
    const { x, c, d } = this;
    for (const l of r.pairing?.links ?? []) {
      const m = d.marks[l.mark];
      if (!m || !this.seen(toPx(this.l, m), 200)) continue;
      const p = r.points[r.ofMark.get(l.mark) ?? -1];
      const [colour, open] = [colourOf(c, p), p?.state === 'waiting'];
      const t = l.text === null ? undefined : d.texts[l.text];
      const other = l.other === undefined ? undefined : d.texts[l.other];
      if (t && p?.state !== 'excluded') this.link(m, t, colour, !open ? 'plain' : p?.issue === 'moved' ? 'moved' : 'ask'); // prettier-ignore
      if (open) {
        if (t) this.frame(t, colour, false);
        if (other) this.frame(other, colour, false);
        this.ring(m, 9, colour);
      } else {
        x.fillStyle = colour;
        x.beginPath();
        x.arc(...toPx(this.l, m), 2.6, 0, 7);
        x.fill();
      }
      if (!t && open) this.sign(m, colour);
    }
    for (const [i, k] of r.ofText) {
      const [t, p] = [d.texts[i], r.points[k]];
      if (t && p?.state === 'waiting') this.frame(t, c.unsure, true);
    }
  }

  private sign(m: Vec2, colour: string) {
    const { x } = this;
    const [px, py] = toPx(this.l, m);
    x.fillStyle = colour;
    x.font = '600 17px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('?', px + 17, py - 14);
  }
}

export function paintDrawing(x: CanvasRenderingContext2D, l: DrawingLook, c: Colours, d: DrawingContent, r: SurveyResult, show: DrawingShow) {
  const roles = r.reading.layers ?? {};
  const rows = (role: string) => new Set(Object.keys(roles).filter((k) => roles[k] === role));
  const p = new Painter(x, l, c, d);
  x.fillStyle = c.paper;
  x.fillRect(0, 0, l.w, l.h);
  p.lines(show.edges);
  const heights = rows('heights');
  if (!show.edges) p.texts((row) => heights.has(row));
  p.marks(rows('points'));
  if (show.links) p.pairs(r);
  const from = show.joining === null ? undefined : d.marks[show.joining];
  if (from) p.ring(from, 14, c.moved, 3);
  if (show.focus) p.ring(show.focus, 44, c.moved, 2.5);
} // prettier-ignore
