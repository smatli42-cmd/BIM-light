// Barva těles v IFC (navrh-3d-tvary T6): IfcStyledItem s IfcSurfaceStyle – jeden styl na barvu a krytí, stejná
// barva jako ve 3D okně. Bez stylu by prohlížeče nábytek ukázaly jednou šedou.
import { en, str, type Raw } from './step.ts';
import type { IfcContext } from './context.ts';

export interface Look {
  readonly name: string;
  /** Barva #rrggbb. */
  readonly color: string;
  /** Krytí 0–1. */
  readonly opacity: number;
}

const channel = (color: string, i: number): number => {
  const hex = color.length === 4 ? color.replace(/[0-9a-f]/gi, '$&$&') : color;
  const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return Number.isFinite(v) ? v / 255 : 0.8;
};

export class SurfaceStyles {
  private readonly made = new Map<string, Raw>();
  constructor(private readonly c: IfcContext) {}

  private style(l: Look): Raw {
    const key = `${l.name}|${l.color}|${l.opacity}`;
    const have = this.made.get(key);
    if (have) return have;
    const { w } = this.c;
    const rgb = w.add('IfcColourRgb', [null, channel(l.color, 0), channel(l.color, 1), channel(l.color, 2)]);
    const none = Array<null>(6).fill(null);
    const shade = w.add('IfcSurfaceStyleRendering', [rgb, 1 - l.opacity, ...none, en('NOTDEFINED')]);
    const s = w.add('IfcSurfaceStyle', [str(l.name), en('BOTH'), [shade]]);
    this.made.set(key, s);
    return s;
  }

  apply(item: Raw, look: Look): void {
    this.c.w.add('IfcStyledItem', [item, [this.style(look)], null]);
  }
}
