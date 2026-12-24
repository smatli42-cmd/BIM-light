// Společný základ tažení úchytů základu (footing-modes.ts): přichycení, náhled příkazu a jeho spuštění na konci.
import type { FootingSolved, Id, Model, Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { ClickOrDrag } from './click-or-drag.ts';

/** Nejmenší rozměr základu (mm), stejný jako mez příkazu footing.resize. */
export const MIN_SIZE = 100;
export const typedText = (typed: string, v: number) => (typed !== '' ? `${typed}▏` : trackerMm(v));

/** Společné: náhled příkazu při tažení a jeho spuštění na konci. */
export abstract class FootingMode extends ClickOrDrag {
  protected preview: Model | null = null;
  protected at: Vec2;

  constructor(
    s: Session,
    protected readonly f: FootingSolved,
    protected readonly grip: Vec2,
    start: PointerInfo,
  ) {
    super(s, start, true);
    this.at = grip;
  }

  protected get id(): Id {
    return this.f.footing.id;
  }

  /** Bod pod kurzorem s přichycením; k taženému základu se nepřichytává. */
  protected snapped(p: PointerInfo, from: Vec2 | null = null): { point: Vec2; exact: boolean } {
    const r = this.s.snap(p.world, { alt: p.alt, orthoOnly: p.shift, exclude: new Set([this.id]), from });
    return { point: r.point, exact: !!r.snap };
  }

  /** Příkaz, který tažení udělá; null = rozměr se nezměnil. */
  protected abstract command(): readonly [string, object] | null;

  protected show() {
    const c = this.command();
    this.preview = c && this.s.editor.preview(c[0], c[1]);
  }

  protected finish() {
    const c = this.command();
    this.done();
    this.preview = null;
    if (c) this.s.run(c[0], c[1]);
  }

  overlay(): Overlay {
    return { previewModel: this.preview, markers: [this.at] };
  }
}
