// Úchyty vikýře v půdorysu (prvky stavby 15: „v půdorysu posun / roztažení tažením, vše se přepočítá“):
// kolečko uprostřed vnějšího líce čela posune vikýř (podél okapu i od okapu, čelo v líci fasády jen podél),
// kolečka na koncích čela mění šířku – pohne se uchopený konec, protější stojí (základ 25). Výsledek je
// jeden příkaz dormer.update (jedno Undo); tracker ukazuje posun / šířku, číslo jde napsat.
import {
  dormerGeometry,
  dot,
  findRoof,
  sub,
  type Dormer,
  type DormerGeometry,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag } from './click-or-drag.ts';

/** Geometrie vikýře (nevychází-li, null). */
export function dormerGeo(m: Model, d: Dormer): DormerGeometry | null {
  const roof = findRoof(m, d.roofId);
  const g = roof ? dormerGeometry(m, roof, d) : null;
  return g && typeof g !== 'string' ? g : null;
}

/** Body úchytů: 0 = střed čela, 1 = konec čela u bočnice A, 2 = u bočnice B. */
export function dormerGripPoints(g: DormerGeometry): Vec2[] {
  return [g.at((g.s0 + g.s1) / 2, g.vf), g.at(g.s0, g.vf), g.at(g.s1, g.vf)];
}

export class DormerGripMode extends ClickOrDrag {
  readonly hint =
    'Táhni úchyt vikýře: střed čela posune vikýř, konec čela mění šířku. Číslo a Enter zadá posun / šířku, Esc zruší.';
  private params: Record<string, unknown> | null = null;
  private preview: Model | null = null;
  private value = 0;
  private readonly from: Vec2;

  constructor(
    s: Session,
    private readonly d: Dormer,
    private readonly g: DormerGeometry,
    private readonly index: number,
    start: PointerInfo,
  ) {
    super(s, start, true);
    this.from = dormerGripPoints(g)[index] ?? start.world;
  }

  protected override rules() {
    return [this.index === 0 ? 'any' : 'positive'] as const;
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const typed = this.typedValue();
    const q = this.s.snap(p.world, { alt: p.alt }).point;
    const delta = sub(q, this.from);
    const ds = dot(delta, this.g.edge.d);
    const st = this.d.settings;
    if (this.index === 0) {
      this.value = typed ?? ds;
      const dv = st.front === 'facade' || typed !== null ? 0 : dot(delta, this.g.edge.n);
      this.params = { dormerId: this.d.id, along: Math.round(this.d.along + this.value) };
      if (Math.abs(dv) > 0.5) this.params['eaveDistance'] = Math.max(0, Math.round(st.eaveDistance + dv));
    } else {
      const sign = this.index === 1 ? -1 : 1;
      this.value = typed ?? Math.round(st.width + sign * ds);
      const grow = this.value - st.width;
      this.params = {
        dormerId: this.d.id,
        width: Math.round(this.value),
        along: Math.round(this.d.along + (sign * grow) / 2),
      };
    }
    this.preview = this.s.editor.preview('dormer.update', this.params);
  }

  protected finish() {
    this.done();
    const p = this.params;
    this.preview = null;
    if (p) this.s.run('dormer.update', p);
  }

  tracker(): TrackerField[] {
    const t = this.s.typed.len;
    const label = this.index === 0 ? 'Posun' : 'Šířka';
    return [{ label, value: t !== '' ? `${t}▏` : trackerMm(this.value), active: true }];
  }

  overlay(): Overlay {
    return { previewModel: this.preview, markers: [this.from] };
  }
}
