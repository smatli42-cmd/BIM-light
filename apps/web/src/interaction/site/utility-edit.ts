// Úpravy hotové přípojky v situaci: klik ji vybere, úchyty jsou body trasy a středy úseků (tah za střed přidá lom), napsané
// číslo je přesný posun. Tah je společná služba PlaneDrag, výsledek uloží site.updateUtility.
import {
  zoneBand,
  bandHalf,
  jtskToPlan,
  viewBackdrops,
  type SiteUtility,
  type Vec2,
  type View,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { Session } from '../../session/session.ts';
import { pickedUtility, pickParcel, pickUtility } from '../../session/site-ui.ts';
import { PlaneDrag, type PlaneDragView } from '../plane-drag.ts';
import { EMPTY_OVERLAY, type KeyInfo, type Overlay, type PointerInfo } from '../types.ts';
import { frameOf, snapInSite, toHouse } from './plan-snap.ts';
import { segments } from './utility-tool.ts';

const PICK_PX = 5;
const GRIP_PX = 8;

export interface UtilityGrip {
  readonly at: Vec2;
  /** Bod trasy, nebo úsek, do kterého přibude lom. */
  readonly index: number;
  readonly bend: boolean;
}

const mid = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function toSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export class UtilityEdit {
  private drag: PlaneDrag | null = null;
  /** Trasa během tahu. */
  private moved: readonly Vec2[] | null = null;

  constructor(
    private readonly s: Session,
    private readonly view: () => View | null,
    private readonly viewport: Pick<Viewport, 'px'>,
  ) {}

  private route = (u: SiteUtility): Vec2[] =>
    u.points.map((p) => jtskToPlan(frameOf(this.s, this.view()), p));

  private shown(id: 'utilities' | 'zones'): boolean {
    const v = this.view();
    return !!v && viewBackdrops(this.s.model, v).some((b) => b.id === id && b.visible);
  }

  /** Úchyty vybrané přípojky. */
  get grips(): readonly UtilityGrip[] {
    const u = this.shown('utilities') ? pickedUtility(this.s) : null;
    if (!u) return [];
    const points = this.moved ?? this.route(u);
    return [
      ...points.map((at, index) => ({ at, index, bend: false })),
      ...segments(points).map(([a, b], index) => ({ at: mid(a, b), index, bend: true })),
    ];
  }

  private at(p: Vec2): SiteUtility | null {
    if (!this.shown('utilities')) return null;
    const near = (u: SiteUtility) => Math.min(...segments(this.route(u)).map(([a, b]) => toSegment(p, a, b)));
    const list = (this.s.model.site?.utilities ?? []).map((u) => ({ u, d: near(u) }));
    const best = list.sort((a, b) => a.d - b.d)[0];
    return best && best.d <= this.viewport.px(PICK_PX) ? best.u : null;
  }

  /** Bod je zvednutý: další klik ho položí, i kdyby pod ním bylo číslo parcely. */
  get active(): boolean {
    return !!this.drag?.active;
  }

  /** Klik na úchyt nebo čáru; false = nic tu není. */
  down(p: PointerInfo): boolean {
    if (this.drag?.active) return true;
    const reach = this.viewport.px(GRIP_PX);
    const grip = this.grips.find((g) => Math.hypot(g.at.x - p.world.x, g.at.y - p.world.y) <= reach);
    const own = pickedUtility(this.s);
    if (grip && own) {
      this.start(own, grip, p);
      return true;
    }
    const u = this.at(p.world);
    if (u) pickUtility(this.s, u.id);
    return !!u;
  }

  private start(u: SiteUtility, grip: UtilityGrip, p: PointerInfo) {
    const old = this.route(u);
    const route = grip.bend ? [...old.slice(0, grip.index + 1), grip.at, ...old.slice(grip.index + 1)] : old;
    const index = grip.bend ? grip.index + 1 : grip.index;
    const from = route[index - 1] ?? route[index + 1] ?? null;
    const guidePoints = route.filter((_, i) => i !== index);
    const drop = () => void (this.moved = null);
    this.drag = new PlaneDrag(
      {
        pickUp: true,
        begin: () => undefined,
        rollback: drop,
        cancel: drop,
        click: () => undefined,
        apply: (d, free) => {
          const raw = { x: grip.at.x + d.x, y: grip.at.y + d.y };
          const shift = this.shift;
          const r = snapInSite(this.s, this.view(), this.viewport, raw, { from, shift, alt: free, guidePoints, exclude: u.id }); // prettier-ignore
          this.moved = route.map((q, i) => (i === index ? r.point : q));
          return { at: r.point, label: r.label, guides: r.guides };
        },
        commit: () => {
          const points = (this.moved ?? route).map((q) => toHouse(this.s, this.view(), q));
          this.moved = null;
          this.s.run('site.updateUtility', { utilityId: u.id, points });
        },
      },
      p.world,
      p.screen,
    );
  }

  private shift = false;

  /** true = táhne se. */
  move(p: PointerInfo): boolean {
    this.shift = p.shift;
    this.drag?.move(p.world, p.screen, p.alt);
    return !!this.drag?.active;
  }

  up(): boolean {
    if (!this.drag?.active) return false;
    this.drag.up();
    return true;
  }

  key(k: KeyInfo): boolean {
    if (this.drag?.active && this.drag.key(k.key)) return true;
    const u = pickedUtility(this.s);
    if (!u || (k.key !== 'Delete' && k.key !== 'Backspace')) return false;
    this.s.run('site.deleteUtility', { utilityIds: [u.id] });
    return true;
  }

  /** Esc: vrátí tah, pak zruší výběr. */
  escape(): boolean {
    if (this.drag?.active) {
      this.drag.key('Escape');
      this.drag = null;
      this.moved = null;
    } else if (pickedUtility(this.s)) pickParcel(this.s, null);
    else return false;
    return true;
  }

  hint(): string | null {
    if (this.drag?.active) return 'Pusť bod na novém místě, nebo napiš posun v mm a Enter. Esc ho vrátí.';
    return this.grips.length ? 'Táhni bod trasy, tah za střed úseku přidá lom. Delete přípojku smaže.' : null;
  }

  /** Popis tahu u kurzoru. */
  get dragView(): PlaneDragView | null {
    return this.drag?.active ? this.drag.view() : null;
  }

  overlay(): Overlay {
    const u = pickedUtility(this.s);
    if (!u || !this.moved) return EMPTY_OVERLAY;
    const half = this.shown('zones') ? bandHalf(u) * 1000 : 0;
    return { lines: segments(this.moved), ghosts: half ? zoneBand(this.moved, half) : [] };
  }
}
