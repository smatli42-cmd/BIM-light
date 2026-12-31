// Úpravy 2D kresby v půdorysu (ED1): nástroj půdorysu nad motorem úprav (engine.ts) – hostitel dodá
// přichycení půdorysu (s.snap, kroky 15°), kresbu podlaží pod kurzorem a výběr. Náhled = model z jádra.
import { draftsAt, viewScale, type Id } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, ToolId, TrackerField } from '../../types.ts';
import { snapLabel } from '../wall-chain.ts';
import { DraftEditEngine, type EditHost } from './engine.ts';
import { editLines } from './paint.ts';
import { leaveSurface, surfaceHint } from './surface.ts';

const ofStorey = (s: Session, id: Id) => {
  const o = s.model.drafts[id]?.owner;
  return o?.kind === 'storey' && o.storeyId === s.storeyId;
};

export function planEditHost(s: Session): EditHost {
  const owner = () => ({ kind: 'storey' as const, storeyId: s.storeyId });
  return {
    s,
    owner,
    px: (n) => s.viewport.px(n),
    snap(raw, from, shift, alt) {
      const r = s.snap(raw, { from, orthoOnly: shift, alt, angleStep: 15 });
      return { point: r.point, label: r.snap ? snapLabel(r) : null };
    },
    pick: (p) => draftsAt(s.model, s.view, owner(), p, s.viewport.px(5))[0]?.id ?? null,
    owned: () => Object.keys(s.model.drafts).filter((id) => ofStorey(s, id)),
    textScale: () => viewScale(s.view),
    selected: () => s.selection.drafts.filter((id) => ofStorey(s, id)),
  };
}

export class DraftEditTool implements Tool {
  readonly engine: DraftEditEngine;

  constructor(
    private readonly s: Session,
    readonly id: ToolId,
  ) {
    this.engine = new DraftEditEngine(planEditHost(s), id);
  }

  hint = () => surfaceHint() ?? this.engine.hint();
  move = (p: PointerInfo) => {
    leaveSurface();
    this.engine.move(p.world, p.shift, p.alt);
  };
  down = (p: PointerInfo) => this.engine.down(p.world, p.button, p.shift, p.alt);
  up = () => this.engine.up();
  key = (k: KeyInfo) => this.engine.key(k);
  escape = () => this.engine.escape();
  drawing = () => this.engine.drawing();
  tracker = (): TrackerField[] | null => this.engine.tracker();

  overlay(): Overlay {
    const e = this.engine;
    const snap = e.snapLabel && e.cur ? { point: e.cur, label: e.snapLabel } : null;
    return {
      snap,
      markers: e.inputs.map((i) => i.point),
      lines: editLines(e),
      hover: e.marked(),
      previewModel: e.preview(),
    };
  }
}
