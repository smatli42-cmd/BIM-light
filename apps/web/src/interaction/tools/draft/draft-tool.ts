// Nástroje 2D kresby v půdorysu (základ 22): Čára, Řetězová čára, Oblouk, Kružnice, Obdélník, Šrafa. Kreslení
// dělá DraftEngine (společný s oknem řezu), tady je jen přichytávání půdorysu (stěny, desky, 2D kresba
// podlaží – základ 20; pomocné čáry z bodů, kroky 15°, rovnoběžně a kolmo k hranám jako u přesunu) a náhled z jádra (náhled příkazu draft.create, stejná grafika jako hotová kresba).
import { furnitureAt } from '@bim-light/core';
import { newTextHeight } from '../../../session/plan-text-snap.ts';
import { snapLabel } from '../wall-chain.ts';
import type { Session } from '../../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, ToolId, TrackerField } from '../../types.ts';
import type { Segment } from '../wall-segment.ts';
import { DRAFT_TOOL_KIND } from './draft-kinds.ts';
import { DraftEngine, type DraftHost } from './draft-engine.ts';
import { draftEdgeDirs } from './edge-dirs.ts';

export class DraftTool implements Tool {
  readonly engine: DraftEngine;
  private guides: readonly (readonly [{ x: number; y: number }, { x: number; y: number }])[] = [];
  private label: string | null = null;

  constructor(
    private readonly s: Session,
    readonly id: ToolId,
  ) {
    const host: DraftHost = {
      s,
      owner: () => ({ storeyId: s.storeyId }),
      px: (n) => s.viewport.px(n),
      toScreen: (p) => s.viewport.toScreen(p),
      // Popiska nábytku (I1c): hrot do skříně / předmětu převezme jeho označení.
      labelLink: (tip) => {
        const id = furnitureAt(s.model, s.storeyId, tip);
        return id ? { elementId: id } : null;
      },
      snap: (raw, from, prevDir, shift, alt, guidePoints) => {
        const edgeDirs = draftEdgeDirs(s);
        const textHeight = id === 'draftText' ? newTextHeight(s) : undefined;
        const o = { from, prevDir, orthoOnly: shift, alt, guidePoints, angleStep: 15, edgeDirs, textHeight };
        const r = s.snap(raw, o);
        this.guides = r.guides;
        this.label = r.snap ? snapLabel(r) : null;
        return { point: r.point, label: this.label, guides: r.guides };
      },
    };
    this.engine = new DraftEngine(host, DRAFT_TOOL_KIND[id] ?? 'line');
  }

  hint = () => this.engine.hint();
  move = (p: PointerInfo) => this.engine.move(p.world, p.shift, p.alt);
  down = (p: PointerInfo) => this.engine.down(p.world, p.button, p.shift, p.alt);
  up() {}
  dblclick = () => this.engine.finish();
  key = (k: KeyInfo) => this.engine.key(k);
  escape = () => this.engine.escape();
  drawing = () => this.engine.drawing();
  tracker = (): TrackerField[] | null => this.engine.tracker();

  /** Plovoucí nabídka druhu úseku (řetězová čára, šrafa mnohoúhelníkem) – jako u Stěny. */
  segmentMenu = () => this.engine.menu();
  setSegment = (seg: Segment) => this.engine.setSegment(seg);

  overlay(): Overlay {
    const e = this.engine;
    const snap = this.label && e.cur ? { point: e.cur, label: this.label } : null;
    const shape = e.previewShape();
    const markers = [...e.points, ...(e.through ? [e.through] : [])];
    const previewModel = shape ? this.s.editor.preview('draft.create', e.params(shape)) : null;
    return { snap, guides: this.guides, markers, previewModel };
  }
}
