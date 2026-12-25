// Nástroj Prostup základem (Z3, maketa N1 a PR1): klik na pas v něm udělá prostup příkazem footing.addOpening.
// Osa se chytá středu pasu, odskoků a jiných prostupů (Alt vypne), psané číslo = vzdálenost od začátku pasu.
import {
  snapAlong,
  stripEdges,
  stripPoint,
  stripUnder,
  unrolledFooting,
  type FootingSolved,
  type Vec2,
} from '@bim-light/core';
import { footingOpeningDefaults, stripPlace } from '../../session/footing-along.ts';
import { ownOutlines } from '../../session/footing-outlines.ts';
import { openFoundationPlan } from '../../session/footing-state.ts';
import { SNAP_PX, type Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { trackerMm } from '../tracker-fields.ts';

interface Place {
  readonly strip: FootingSolved;
  readonly at: number;
  readonly length: number;
  readonly label: string | null;
}

export class FootingOpeningTool implements Tool {
  readonly id = 'footingOpening';
  private place: Place | null = null;
  private typed = '';

  constructor(private readonly s: Session) {}

  hint = (): string =>
    'Klikni na pas, udělá se v něm prostup. Číslo a Enter = osa od začátku pasu, Alt bez přichycení, Esc konec.';

  private find(p: PointerInfo): Place | null {
    const { model, storeyId, viewport } = this.s;
    const hit = stripUnder(model, storeyId, p.world);
    const u = hit && unrolledFooting(model, hit.strip.footing.id);
    if (!hit || !u) return null;
    const { width } = footingOpeningDefaults(this.s);
    const { at, label } = snapAlong(u, hit.at, viewport.px(SNAP_PX), { free: p.alt, width });
    return { strip: hit.strip, at, label, length: u.length };
  }

  private params(at = this.place?.at) {
    if (!this.place) return null;
    const d = footingOpeningDefaults(this.s);
    const { shape, width, height, bottom } = d;
    const text = { ...(d.name && { name: d.name }), ...(d.discipline && { discipline: d.discipline }) };
    return { footingId: this.place.strip.footing.id, at, shape, width, height, bottom, ...text };
  }

  move(p: PointerInfo) {
    if (!this.typed) this.place = this.find(p);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.typed = '';
    this.move(p);
    if (this.place) this.create(this.place.at);
  }

  up() {}

  private create(at: number) {
    const { s } = this;
    const r = s.run('footing.addOpening', this.params(at));
    if (!r.ok || s.view.kind === 'foundation') return;
    const { storeyId } = s;
    s.toast('Prostup je v půdorysu základů.', 'ok', {
      label: 'Otevřít',
      run: () => openFoundationPlan(s, storeyId),
    });
  }

  key({ key, ctrl }: KeyInfo): boolean {
    if (!this.place || ctrl) return false;
    if (/^[0-9]$/.test(key)) this.typed += key;
    else if (key === 'Backspace' && this.typed) this.typed = this.typed.slice(0, -1);
    else if (key === 'Enter' && this.typed) {
      this.create(Number(this.typed));
      this.typed = '';
    } else return false;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    if (!this.typed) return false;
    this.typed = '';
    return true;
  }

  /** Obrys prostupu přes celou šířku pasu; příkaz se při pohybu myši nezkouší (přepočet všech základů). */
  private planned(): readonly Vec2[] | null {
    const { place } = this;
    if (!place) return null;
    const at = this.typed ? Number(this.typed) : place.at;
    const half = footingOpeningDefaults(this.s).width / 2;
    const [lo, hi] = stripEdges(place.strip);
    const corner = (x: number, o: number) => stripPoint(place.strip, x, o);
    return [corner(at - half, lo), corner(at + half, lo), corner(at + half, hi), corner(at - half, hi)];
  }

  overlay(): Overlay {
    const { s, place } = this;
    const dashed = s.view.kind === 'foundation' ? [] : ownOutlines(s.model, s.storeyId);
    const plan = this.planned();
    const snap = place?.label &&
      !this.typed && { point: stripPoint(place.strip, place.at, 0), label: place.label };
    return { dashed, ghosts: plan ? [plan] : [], snap: snap || null };
  }

  tracker(): readonly TrackerField[] | null {
    const p = this.place;
    if (!p) return null;
    const d = footingOpeningDefaults(this.s);
    const at = this.typed ? Number(this.typed) : p.at;
    const size = d.shape === 'circle' ? `⌀ ${d.width}` : `${d.width} × ${d.height}`;
    return [
      { label: 'Pas', value: stripPlace(this.s, p.strip.footing.id), active: false },
      { label: 'Prostup', value: size, active: false },
      { label: 'Od začátku', value: this.typed || trackerMm(at), active: true },
      { label: 'Od konce', value: trackerMm(p.length - at), active: false },
    ];
  }
}
