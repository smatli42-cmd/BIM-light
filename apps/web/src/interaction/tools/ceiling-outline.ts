// Vlastní obrys podhledu: kreslí ho společný DraftEngine (docs/standard-rucni-kresleni.md) se vším, co umí 2D kresba –
// přichycení, úhlové kroky, délka a úhel číslem, oblouky klávesou M. Hotový tvar převezme nástroj jako body a oblouky.
import { pathPolyline, type DraftShape, type Vec2 } from '@bim-light/core';
import { ceilingDefaults, type CeilingShape } from '../../session/ceiling-state.ts';
import type { Session } from '../../session/session.ts';
import { DRAG_PX } from '../mode.ts';
import type { PointerInfo } from '../types.ts';
import { DraftEngine, type DraftHost } from './draft/draft-engine.ts';
import type { DraftToolKind } from './draft/draft-kinds.ts';
import { snapLabel } from './wall-chain.ts';

/** Náhled oblouku při kreslení po 5°; do modelu jde oblouk jako oblouk (návrh podhledů P4). */
const ARC_STEP = 5;
/** Vyboulení čtvrtkruhu: kruh se ukládá jako čtyři. */
const QUARTER = Math.SQRT2 - 1;

/** Obrys pro příkaz: body a vyboulení úseků, bez oblouků jen body. */
export interface OutlineRing {
  readonly points: Vec2[];
  readonly bulges?: number[];
}

const KIND: Readonly<Record<CeilingShape, DraftToolKind>> = {
  rect: 'rect',
  rotated: 'rect',
  polygon: 'polyline',
  circle: 'circle',
};

/** Obrys z nakresleného tvaru; otevřený řetěz se uzavře rovným úsekem, null = zatím to plocha není. */
export function outlineRing(shape: DraftShape | null): OutlineRing | null {
  if (shape?.kind === 'circle') {
    const { center: c, radius: r } = shape;
    const points = [
      { x: c.x + r, y: c.y },
      { x: c.x, y: c.y + r },
      { x: c.x - r, y: c.y },
      { x: c.x, y: c.y - r },
    ];
    return { points, bulges: points.map(() => QUARTER) };
  }
  if (shape?.kind !== 'polyline') return null;
  const { points, closed } = shape.path;
  const bulges = closed ? shape.path.bulges : [...shape.path.bulges, 0];
  const arcs = bulges.some((b) => Math.abs(b) > 1e-6);
  if (points.length < 3 && !arcs) return null;
  return { points: [...points], ...(arcs && { bulges: [...bulges] }) };
}

/** Obrys k zobrazení: oblouky rozložené na tětivy. */
export function outlinePoints(shape: DraftShape | null): Vec2[] | null {
  const ring = outlineRing(shape);
  if (!ring?.bulges) return ring?.points ?? null;
  return pathPolyline({ points: ring.points, bulges: ring.bulges, closed: true }, ARC_STEP);
}

/** Stejné kreslení jako 2D kresba, jen metodu obdélníku a kružnice určuje panel podhledu. */
class OutlineEngine extends DraftEngine {
  constructor(
    host: DraftHost,
    private readonly shape: CeilingShape,
  ) {
    super(host, KIND[shape]);
  }
  override get d() {
    return { ...super.d, rect: this.shape === 'rotated' ? 'rotated' : '2pt', circle: 'center' } as const;
  }
}

export class CeilingOutline {
  readonly shape: CeilingShape;
  private readonly engine: DraftEngine;
  private guides: readonly (readonly [Vec2, Vec2])[] = [];
  private label: string | null = null;
  private pressed: PointerInfo | null = null;

  constructor(s: Session, done: (ring: OutlineRing) => void, shape = ceilingDefaults(s).shape) {
    this.shape = shape;
    this.engine = new OutlineEngine(
      {
        s,
        owner: () => ({ storeyId: s.storeyId }),
        px: (n) => s.viewport.px(n),
        snap: (raw, from, prevDir, shift, alt, guidePoints) => {
          const r = s.snap(raw, { from, prevDir, orthoOnly: shift, alt, guidePoints, angleStep: 15 });
          this.guides = r.guides;
          this.label = r.snap ? snapLabel(r) : null;
          return { point: r.point, label: this.label, guides: r.guides };
        },
        commit: (shape) => {
          const ring = outlineRing(shape);
          if (ring) return done(ring);
          s.toast('Obrys potřebuje aspoň 3 body.', 'bad');
          return false;
        },
      },
      this.shape,
    );
  }

  get drawing(): boolean {
    return this.engine.points.length > 0;
  }

  hint(): string {
    if (this.shape === 'polygon')
      return this.drawing
        ? 'Klikněte další bod (M = oblouk, číslo = délka). Klik na první bod nebo Enter obrys uzavře, Esc zruší.'
        : 'Klikněte první bod obrysu podhledu.';
    if (!this.drawing)
      return this.shape === 'rect'
        ? 'Klikněte první roh obrysu, nebo ho nakreslete tažením.'
        : 'Tažením nakreslete obrys podhledu.';
    if (this.shape === 'circle') return 'Klikněte na okraj kruhu, nebo napište poloměr a Enter.';
    return this.shape === 'rotated' && this.engine.points.length === 1
      ? 'Klikněte konec první strany, nebo napište délku a Enter.'
      : this.shape === 'rotated'
        ? 'Klikněte protější stranu, nebo napište šířku a Enter.'
        : 'Klikněte protější roh, nebo napište šířku, Tab, hloubku a Enter.';
  }

  move = (p: PointerInfo) => this.engine.move(p.world, p.shift, p.alt);

  down(p: PointerInfo) {
    const first = !this.drawing;
    this.engine.down(p.world, p.button, p.shift, p.alt);
    this.pressed = first && p.button === 0 && this.shape !== 'polygon' ? p : null;
  }

  /** Tah od stisku k puštění dá totéž co dva kliky. */
  up(p: PointerInfo) {
    const from = this.pressed;
    this.pressed = null;
    if (!from || !this.drawing) return;
    if (Math.hypot(p.screen.x - from.screen.x, p.screen.y - from.screen.y) <= DRAG_PX) return;
    this.engine.down(p.world, 0, p.shift, p.alt);
  }

  finish = () => this.engine.finish();
  key: DraftEngine['key'] = (k) => this.engine.key(k);
  escape = () => this.engine.escape();
  tracker = () => this.engine.tracker();
  menu = () => this.engine.menu();
  setSegment: DraftEngine['setSegment'] = (seg) => this.engine.setSegment(seg);

  overlay() {
    const e = this.engine;
    const points = outlinePoints(e.previewShape());
    const [a] = e.points;
    return {
      snap: this.label && e.cur ? { point: e.cur, label: this.label } : null,
      guides: this.guides,
      markers: [...e.points, ...(e.through ? [e.through] : [])],
      ghosts: points ? [points] : [],
      lines: !points && a && e.cur ? [[a, e.cur] as const] : [],
    };
  }
}
