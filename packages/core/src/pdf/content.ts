// Obsah stránky PDF: zápis operátorů kresby v mm papíru s osou y dolů (jako obrazovka). Drží stav pera, aby se
// neopakoval, a otevírá vrstvy (volitelný obsah): víc jmen = kresba je vidět, jen když jsou zapnuté všechny.
import type { Vec2 } from '../geometry/index.ts';

/** Číslo pro PDF: 3 desetinná místa (mikrometr papíru), bez zbytečných nul. */
export function num(v: number): string {
  if (!Number.isFinite(v)) throw new Error('Kresba obsahuje souřadnici, která není číslo');
  // Rychlá cesta: celé tisíciny se vypíšou samy bez zbytečných nul. Těsně u půlky rozhoduje přesný zápis toFixed.
  const k = v * 1000;
  const r = Math.round(k);
  if (Math.abs(k) < 1e12 && Math.abs(Math.abs(k - r) - 0.5) > 1e-3) return r === 0 ? '0' : String(r / 1000);
  const s = v.toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

const pt = (p: Vec2) => `${num(p.x)} ${num(p.y)}`;

/** Barva #rrggbb jako tři čísla 0–1; jiný zápis = černá. */
export function rgb(color: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim());
  return m ? [1, 2, 3].map((i) => num(parseInt(m[i] as string, 16) / 255)).join(' ') : '0 0 0';
}

interface State {
  stroke: string;
  fill: string;
  width: number;
  dash: string;
  join: number;
  alpha: number;
}
const START: State = { stroke: '', fill: '', width: -1, dash: '[] 0', join: 0, alpha: 1 };

/** Zdroje stránky: jména vrstev a průhledností přidělí dokument. */
export interface ContentResources {
  layer(name: string): string;
  alpha(value: number): string;
}

export class Content {
  private readonly ops: string[] = [];
  private s: State = { ...START };
  private readonly stack: State[] = [];
  private open: readonly string[] = [];

  constructor(
    private readonly res: ContentResources,
    private readonly layered: boolean,
  ) {}

  raw(op: string): void {
    this.ops.push(op);
  }

  save(): void {
    this.stack.push({ ...this.s });
    this.ops.push('q');
  }

  restore(): void {
    this.s = this.stack.pop() ?? { ...START };
    this.ops.push('Q');
  }

  /** Provede zápis celý, nebo vůbec: po chybě vrátí obsah i stav pera a vrací false. */
  attempt(write: () => void): boolean {
    const [ops, stack, state, open] = [this.ops.length, this.stack.length, { ...this.s }, this.open];
    try {
      write();
      return true;
    } catch {
      this.ops.length = ops;
      this.stack.length = stack;
      this.s = state;
      this.open = open;
      return false;
    }
  }

  /** Přepne vrstvy; společný začátek zůstane otevřený. */
  layers(names: readonly string[]): void {
    if (!this.layered) return;
    let same = 0;
    while (same < names.length && names[same] === this.open[same]) same++;
    for (let i = this.open.length; i > same; i--) this.ops.push('EMC');
    for (const n of names.slice(same)) this.ops.push(`/OC /${this.res.layer(n)} BDC`);
    this.open = names;
  }

  stroke(color: string, widthMm: number, dash: readonly number[] = [], join = 0, phase = 0): void {
    // PDF záporný posun vzoru nezná; vzor s lichým počtem dílů se opakuje až po dvou průchodech.
    const period = dash.reduce((a, b) => a + b, 0) * (dash.length % 2 ? 2 : 1);
    const shift = phase < 0 && period > 0 ? (phase % period) + period : phase;
    const d = `[${dash.map(num).join(' ')}] ${num(shift)}`;
    if (this.s.stroke !== color) this.ops.push(`${rgb((this.s.stroke = color))} RG`);
    if (this.s.width !== widthMm) this.ops.push(`${num((this.s.width = widthMm))} w`);
    if (this.s.dash !== d) this.ops.push(`${(this.s.dash = d)} d`);
    if (this.s.join !== join) this.ops.push(`${(this.s.join = join)} j`);
  }

  fill(color: string): void {
    if (this.s.fill !== color) this.ops.push(`${rgb((this.s.fill = color))} rg`);
  }

  alpha(value: number): void {
    if (this.s.alpha !== value) this.ops.push(`/${this.res.alpha((this.s.alpha = value))} gs`);
  }

  path(points: readonly Vec2[], closed: boolean): void {
    points.forEach((p, i) => this.ops.push(`${pt(p)} ${i ? 'l' : 'm'}`));
    if (closed) this.ops.push('h');
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.ops.push(`${num(x)} ${num(y)} ${num(w)} ${num(h)} re`);
  }

  toString(): string {
    return this.ops.join('\n');
  }
}
