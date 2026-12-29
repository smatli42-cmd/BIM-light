// Pero šrafy pro PDF: tvary šrafy jsou ze společného kreslení (hatch/paint.ts), tady se zapíšou jen části, které
// zasahují do plochy vrstvy. Úsečky se zkrátí na plochu, takže soubor nemá tisíce čar schovaných za ořezem.
import { maxOf, minOf } from '../geometry/long-list.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { HatchPen } from '../hatch/pen.ts';
import type { Content } from './content.ts';

interface Sub {
  pts: Vec2[];
  closed: boolean;
}
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const boxOf = (pts: readonly Vec2[]): Box => ({
  x0: minOf(pts.map((p) => p.x)),
  y0: minOf(pts.map((p) => p.y)),
  x1: maxOf(pts.map((p) => p.x)),
  y1: maxOf(pts.map((p) => p.y)),
});

/** Kružnice jako dvanáctiúhelník: značka má do 2 mm, odchylka je v setinách milimetru. */
const ARC_STEPS = 12;

export class PdfHatchPen implements HatchPen {
  strokeStyle: unknown;
  fillStyle: unknown;
  lineDashOffset = 0;
  private dash: number[] = [];
  private subs: Sub[] = [];
  private readonly box: Box;

  constructor(
    private readonly out: Content,
    private readonly polygon: readonly Vec2[],
    private readonly color: string,
    private readonly widthMm: number,
  ) {
    this.box = boxOf(polygon);
  }

  setLineDash(dash: number[]): void {
    this.dash = dash;
  }
  beginPath(): void {
    this.subs = [];
  }
  moveTo(x: number, y: number): void {
    this.subs.push({ pts: [{ x, y }], closed: false });
  }
  lineTo(x: number, y: number): void {
    this.subs[this.subs.length - 1]?.pts.push({ x, y });
  }
  closePath(): void {
    const s = this.subs[this.subs.length - 1];
    if (s) s.closed = true;
  }

  arc(x: number, y: number, r: number): void {
    const s = this.subs[this.subs.length - 1];
    if (!s) return;
    s.pts = Array.from({ length: ARC_STEPS }, (_, i) => {
      const a = (i / ARC_STEPS) * 2 * Math.PI;
      return { x: x + r * Math.cos(a), y: y + r * Math.sin(a) };
    });
    s.closed = true;
  }

  stroke(): void {
    const shown = this.subs.map((s) => this.trim(s)).filter((s) => s !== null);
    if (!shown.length) return;
    this.out.stroke(this.color, this.widthMm, this.dash, 0, this.lineDashOffset);
    shown.forEach((s) => this.out.path(s.pts, s.closed));
    this.out.raw('S');
  }

  fill(): void {
    const shown = this.subs.filter((s) => this.touches(s.pts));
    if (!shown.length) return;
    this.out.fill(this.color);
    shown.forEach((s) => this.out.path(s.pts, true));
    this.out.raw('f');
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.out.fill(this.color);
    this.out.rect(x, y, w, h);
    this.out.raw('f');
  }

  /** Úsečku zkrátí na plochu (čárkovanou o celé vzory); jiný tvar nechá celý, nebo vynechá. */
  private trim(s: Sub): Sub | null {
    const [a, b] = s.pts;
    if (!a || !b) return null;
    if (s.pts.length > 2 || s.closed) return this.touches(s.pts) ? s : null;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const range = len > 0 ? this.inside(a, b) : null;
    if (!range) return null;
    const pad = this.widthMm / len;
    const period = this.dash.reduce((x, y) => x + y, 0) / len;
    const from = Math.max(0, range[0] - pad);
    const t0 = period > 0 ? Math.floor(from / period) * period : from;
    const t1 = Math.min(1, range[1] + pad);
    const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    return { pts: [at(t0), at(t1)], closed: false };
  }

  /** První a poslední průsečík přímky úsečky s obrysem plochy (podíl délky); null = mimo. */
  private inside(a: Vec2, b: Vec2): [number, number] | null {
    const d = { x: b.x - a.x, y: b.y - a.y };
    let [t0, t1] = [Infinity, -Infinity];
    this.polygon.forEach((p, i) => {
      const q = this.polygon[(i + 1) % this.polygon.length] as Vec2;
      const sp = (p.x - a.x) * d.y - (p.y - a.y) * d.x;
      const sq = (q.x - a.x) * d.y - (q.y - a.y) * d.x;
      if (sp > 0 === sq > 0 && sp !== 0 && sq !== 0) return;
      for (const e of sp === sq ? [0, 1] : [sp / (sp - sq)]) {
        const h = { x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e };
        const t = ((h.x - a.x) * d.x + (h.y - a.y) * d.y) / (d.x * d.x + d.y * d.y);
        t0 = Math.min(t0, t);
        t1 = Math.max(t1, t);
      }
    });
    return t1 > 0 && t0 < 1 && t1 > t0 ? [Math.max(0, t0), Math.min(1, t1)] : null;
  }

  private touches(pts: readonly Vec2[]): boolean {
    const b = boxOf(pts);
    const [o, w] = [this.box, this.widthMm];
    return b.x1 >= o.x0 - w && b.x0 <= o.x1 + w && b.y1 >= o.y0 - w && b.y0 <= o.y1 + w;
  }
}
