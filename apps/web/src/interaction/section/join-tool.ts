// Nástroj Spojit prvky v okně řezu (logika a stav společné s půdorysem a 3D, interaction/join.ts): klik na trám,
// desku nebo střechu pod kurzorem (řezané i za řezem).
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { joinEscape, joinHint, joinInSection, joinState } from '../join.ts';
import type { PointerInfo } from '../types.ts';
import type { SectionOverlay, SectionTool } from './prims.ts';
import { pickAt } from './select/pick.ts';
import type { SectionSpace } from './space.ts';

const KINDS = ['beam', 'slab', 'roof'];

export class SectionJoinTool implements SectionTool {
  readonly id = 'join';
  private hover: Id | null = null;
  private readonly s: Session;

  constructor(private readonly sp: SectionSpace) {
    this.s = sp.s;
  }

  hint = () => joinHint(this.s);

  move(p: PointerInfo) {
    const kind = (id: Id) => this.s.model.elements[id]?.category ?? '';
    this.hover = pickAt(this.sp, p.world).find((id) => KINDS.includes(kind(id))) ?? null;
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
    } else if (p.button === 0) joinInSection(this.s, this.sp.sectionId, p.world, this.sp.px(4));
  }

  up() {}
  key = () => false;
  escape = () => joinEscape(this.s);
  tracker = () => null;

  overlay(): SectionOverlay {
    const { first } = joinState(this.s);
    return { ...(this.hover && { hover: [this.hover] }), ...(first && { selected: [first] }) };
  }
}
