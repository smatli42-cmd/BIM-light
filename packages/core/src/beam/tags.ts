// Značky a popisy prvků krovu na výkrese (S4d; česká praxe výkresu krovu – v půdorysu krovu i v příčné
// vazbě číslo pozice v kroužku na prvku, u hlavních prvků název a průřez podél prvku; Revit Beam Tag). Kroužek
// a text mají pevnou velikost na papíře (základ 29). Zapínají je a čáru kroužku dávají položky kresby
// `beam.tag` a `beam.label` (beam/draw-items.ts). Stejná pozice na stejném místě výkresu (párové kleštiny,
// krokve za sebou v řezu) se kreslí jen jednou.
import { readableAngle } from '../dimension/layout-text.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PaperSizes } from '../style/types.ts';
import { beamSection } from './geometry.ts';
import { beamPosition } from './positions.ts';
import { profileLabel } from './profile.ts';
import { BEAM_ROLE_NAMES, type Beam } from './types.ts';

/** Průměr kroužku jako násobek výšky textu (jako popiska okna). */
const RING = 2.6;

export interface TagPlace {
  readonly beam: Beam;
  /** Střed prvku na výkrese (půdorys x, y; řez u, z). */
  readonly at: Vec2;
  /** Směr osy prvku na výkrese (nulový = prvek kolmo k výkresu, např. sloupek v půdorysu). */
  readonly dir: Vec2;
  /** Čára kroužku a odkazu (barva i pro číslo); null = bez značky pozice. */
  readonly ring: Stroke | null;
  /** Barva popisu; null = bez popisu. */
  readonly label: string | null;
}

/** Co položky `beam.tag` a `beam.label` prvku zapínají. */
export const tagLook = (g: ElementGraphics): Pick<TagPlace, 'ring' | 'label'> => ({
  ring: g.item('beam.tag')?.stroke ?? null,
  label: g.item('beam.label') ? g.effect.lineColor : null,
});

export interface TagOptions {
  readonly scale: number;
  readonly sizes: PaperSizes;
}

/** Popis prvku: „krokev 100/160“. */
export function beamLabel(m: Model, b: Beam): string {
  const s = beamSection(m, b);
  return `${BEAM_ROLE_NAMES[b.role].toLowerCase()} ${profileLabel(s.type?.profile, s.width, s.height)}`;
}

const ring = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: 24 }, (_, i) => ({
    x: c.x + r * Math.cos((i * Math.PI) / 12),
    y: c.y + r * Math.sin((i * Math.PI) / 12),
  }));

function one(m: Model, t: TagPlace, pos: number, o: TagOptions): Primitive[] {
  const h = o.sizes.labelText;
  const r = (RING * h * o.scale) / 2;
  const src = { elementId: t.beam.id, role: 'značka prvku krovu' };
  const len = Math.hypot(t.dir.x, t.dir.y);
  // Prvek kolmo k výkresu (sloupek v půdorysu): kroužek šikmo vedle s odkazovou čarou.
  const flat = len < 1;
  const c = flat ? { x: t.at.x + 1.6 * r, y: t.at.y + 1.6 * r } : t.at;
  const out: Primitive[] = [];
  if (t.ring) {
    out.push(
      { kind: 'line', points: ring(c, r), closed: true, stroke: t.ring, source: src },
      { kind: 'text', at: c, text: String(pos), heightMm: h, angle: 0, color: t.ring.color, source: src },
    );
    if (flat) {
      const k = r / Math.SQRT2;
      out.push({
        kind: 'line',
        points: [t.at, { x: c.x - k, y: c.y - k }],
        closed: false,
        stroke: t.ring,
        source: src,
      });
    }
  }
  if (t.label !== null) {
    const dir = flat ? { x: 1, y: 0 } : { x: t.dir.x / len, y: t.dir.y / len };
    const angle = readableAngle(dir);
    const up = { x: -Math.sin(angle), y: Math.cos(angle) };
    const off = (t.ring ? r : 0) + 0.9 * h * o.scale;
    const at = { x: c.x + up.x * off, y: c.y + up.y * off };
    out.push({
      kind: 'text',
      at,
      text: beamLabel(m, t.beam),
      heightMm: h,
      angle,
      color: t.label,
      source: src,
    });
  }
  return out;
}

/** Značky a popisy prvků; stejná pozice blízko sebe jen jednou. */
export function beamTagPrims(m: Model, places: readonly TagPlace[], o: TagOptions): Primitive[] {
  const shown = places.filter((t) => t.ring || t.label !== null);
  if (!shown.length) return [];
  // Kroužky téže pozice se nesmí překrýt: do průměru kroužku platí první z nich (RD-88).
  const ring = RING * o.sizes.labelText * o.scale;
  const seen = new Map<number, Vec2[]>();
  return shown.flatMap((t) => {
    const pos = beamPosition(m, t.beam.id);
    if (!pos) return [];
    const same = seen.get(pos) ?? [];
    if (same.some((p) => Math.hypot(p.x - t.at.x, p.y - t.at.y) < ring)) return [];
    seen.set(pos, [...same, t.at]);
    return one(m, t, pos, o);
  });
}
