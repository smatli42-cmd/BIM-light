// Nástroj Základy – patka (Z2, maketa N1): klik na sloupek pod něj založí patku, klik na volné místo založí
// samostatnou (přichytává se). Příkaz footing.create, náhled ukáže obrys před klikem, Tab přepne typ.
import {
  footingTypeOptions,
  footingUnder,
  isPost,
  loosePosts,
  pointInPolygon,
  postFoot,
  postTitle,
  type Beam,
  type SnapResult,
} from '@bim-light/core';
import {
  newPadType,
  openFoundationPlan,
  padDefaults,
  padParams,
  plannedFootings,
  plannedOutlines,
} from '../../session/footing-state.ts';
import { ownOutlines } from '../../session/footing-outlines.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool } from '../types.ts';
import { snapLabel } from './wall-chain.ts';

export class FootingPadTool implements Tool {
  readonly id = 'footingPad';
  private post: Beam | null = null;
  private snapRes: SnapResult | null = null;

  constructor(private readonly s: Session) {}

  hint = (): string =>
    'Klikni na sloupek, nebo na volné místo pro samostatnou patku. Tab přepne typ, Esc konec.';

  /** Sloupek pod kurzorem, i ten, který už patku má (bublina to řekne). */
  private postAt(p: PointerInfo): Beam | null {
    const { model, storeyId, viewport } = this.s;
    const all = Object.values(model.elements).filter(
      (e): e is Beam => e.category === 'beam' && isPost(e) && e.storeyId === storeyId,
    );
    const near = viewport.px(8);
    const hit = all.filter((b) => {
      const { outline, at } = postFoot(model, b);
      return pointInPolygon(p.world, outline) || Math.hypot(at.x - p.world.x, at.y - p.world.y) <= near;
    });
    const free = new Set(loosePosts(model, storeyId).map((b) => b.id));
    return hit.find((b) => free.has(b.id)) ?? hit[0] ?? null;
  }

  move(p: PointerInfo) {
    this.post = this.postAt(p);
    this.snapRes = this.post ? null : this.s.snap(p.world, { orthoOnly: p.shift, alt: p.alt });
  }

  /** Parametry příkazu pro místo pod kurzorem; null = sloupek už základ má nebo kurzor ještě není ve výkresu. */
  private params() {
    if (this.post)
      return footingUnder(this.s.model, this.post.id) ? null : padParams(this.s, { postId: this.post.id });
    return this.snapRes && padParams(this.s, { at: this.snapRes.point });
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.move(p);
    const params = this.params();
    if (!params) return void this.s.toast('Pod sloupkem už základ je.', 'bad');
    const mark = newPadType(this.s)?.mark ?? '';
    const { storeyId } = this.s;
    if (!this.s.run('footing.create', params).ok || this.s.view.kind === 'foundation') return;
    this.s.toast(`Patka ${mark} je v půdorysu základů.`, 'ok', {
      label: 'Otevřít',
      run: () => openFoundationPlan(this.s, storeyId),
    });
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== 'Tab') return false;
    const list = footingTypeOptions(this.s.model, 'pad');
    const at = list.findIndex((t) => t.ref === newPadType(this.s)?.ref);
    const next = list[(at + (k.shift ? list.length - 1 : 1)) % list.length];
    if (next) padDefaults(this.s).typeRef = next.ref;
    this.s.changed();
    return true;
  }

  escape = (): boolean => false;
  tracker = () => null;

  overlay(): Overlay {
    const { s, snapRes: r } = this;
    const here = s.view.kind === 'foundation' ? [] : ownOutlines(s.model, s.storeyId);
    return {
      ...{ snap: r?.snap ? { point: r.point, label: snapLabel(r) } : null, guides: r?.guides ?? [] },
      ghosts: this.post ? [[...postFoot(s.model, this.post).outline]] : [],
      dashed: [...here, ...plannedOutlines(s, 'footing.create', this.params())],
    };
  }

  bubble() {
    if (!this.post) return null;
    const title = postTitle(this.s.model, this.post);
    const params = this.params();
    if (!params) return { title, text: 'základ už má' };
    const next = plannedFootings(this.s, 'footing.create', params)[0];
    const size = next?.pad && Object.values(next.pad.sizes)[0];
    const height = next && next.range.top - next.range.bottom;
    const text = size ? `, ${[size.width, size.length, height ?? 0].map(Math.round).join(' × ')}` : '';
    return { title, text: `patka ${newPadType(this.s)?.mark ?? ''}${text}` };
  }
}
