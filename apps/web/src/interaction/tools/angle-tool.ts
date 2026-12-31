// Nástroj Úhel (U, pravidla-interakce kóty 9): klik na dvě stěny vytvoří úhlovou kótu.
// Od prvního kliku jde ze stěny živý úhel ke kurzoru, nad druhou stěnou budoucí kóta (pokyn uživatele 2026-12-31).
// Číslo se mění kliknutím (otočí se vybraná stěna, jinak druhá), zámek funguje (0,05°).
import {
  angleGeometry,
  dist,
  findWall,
  MIN_ANGLE_RADIUS,
  selectableWallGeometry,
  tessellate,
  wallsAt,
  type AngularDimension,
  type Id,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';

/** Poloměr oblouku kóty podle místa kliknutí (zaokrouhlený na 10 mm). */
const radiusAt = (vertex: Vec2, p: Vec2) => Math.max(MIN_ANGLE_RADIUS, Math.round(dist(vertex, p) / 10) * 10);

export class AngleTool implements Tool {
  readonly id = 'angle';
  private first: Id | null = null;
  private hover: Id | null = null;
  private mouse: Vec2 | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    if (this.second && !this.pair) return 'Tato stěna je s první rovnoběžná, úhel nemají.';
    return this.first ? 'Klikni na druhou stěnu. Úhel se zakótuje.' : 'Klikni na první stěnu úhlu.';
  }

  private wall(p: PointerInfo): Id | null {
    return (
      wallsAt(selectableWallGeometry(this.s.model, this.s.view), p.world, this.s.viewport.px(4))[0] ?? null
    );
  }

  /** Stěna pod kurzorem, která by s první tvořila úhel. */
  private get second(): Id | null {
    return this.first && this.hover !== this.first ? this.hover : null;
  }

  /** Budoucí kóta s druhou stěnou pod kurzorem; rovnoběžné stěny úhel nemají. */
  private get pair(): AngularDimension | null {
    const { first, second, mouse } = this;
    const g = first && second && angleGeometry(this.s.model, [first, second]);
    if (!g || !mouse) return null;
    return {
      ...{ id: 'draft-0', kind: 'angular', storeyId: this.s.storeyId, annotationLayerId: '' },
      ...{ locked: false, value: 0, textOverride: null, alignGroupId: null, ownerRef: 1 },
      wallIds: [first, second],
      radius: radiusAt(g.vertex, mouse),
    };
  }

  move(p: PointerInfo) {
    this.mouse = p.world;
    this.hover = this.wall(p);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) {
      this.first = null;
      return;
    }
    const id = this.wall(p);
    if (!id) return;
    if (!this.first) {
      this.first = id;
      return;
    }
    if (id === this.first) return this.s.toast('Vyber dvě různé stěny.', 'bad');
    const g = angleGeometry(this.s.model, [this.first, id]);
    if (!g) return this.s.toast('Stěny jsou rovnoběžné, úhel nemají.', 'bad');
    const radius = radiusAt(g.vertex, p.world);
    this.s.run('dimension.create', {
      kind: 'angular',
      wallIds: [this.first, id],
      ownerRef: 1,
      radius,
      viewId: this.s.viewId,
    });
    this.first = null;
  }

  up() {}

  /** Backspace vrátí první stěnu (standard ručního kreslení 2.12). */
  key(k: KeyInfo): boolean {
    return k.key === 'Backspace' && this.escape();
  }

  drawing = () => !!this.first;

  escape(): boolean {
    if (!this.first) return false;
    this.first = null;
    return true;
  }

  overlay(): Overlay {
    const { first, second, mouse, pair } = this;
    if (!first) return { hover: this.hover ? [this.hover] : [] };
    const other = second && !pair ? findWall(this.s.model, second)?.path : undefined;
    return {
      selected: [first],
      hover: pair && second ? [second] : [],
      barred: other ? [tessellate(other)] : [],
      draftDims: pair ? [pair] : [],
      freeDim: !pair && mouse ? { kind: 'angular', wallId: first, to: mouse } : null,
    };
  }

  tracker() {
    return null;
  }
}
