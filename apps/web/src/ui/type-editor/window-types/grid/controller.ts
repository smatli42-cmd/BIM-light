// Myš a klávesy nad členěním v náhledu (standard-rucni-kresleni 2.3–2.12, etapa RK6): tah sloupku, štulpu a příčky
// jde do interaction/plane-drag.ts, bod nástrojů Sloupek / Štulp / Příčka do interaction/plane-pick.ts. Bez DOM –
// události dostává převedené (mm typu, px obrazovky). Klávesy: C další přichycení, číslo + Enter velikost dílu,
// Backspace, Esc zruší tah nebo vrátí nástroj Výběr, Delete zruší dělení vybraného pole.
import type { Vec2, WindowType } from '@bim-light/core';
import { PlaneDrag, type PlaneDragView } from '../../../../interaction/plane-drag.ts';
import { PlanePick } from '../../../../interaction/plane-pick.ts';
import type { PicPanel } from '../../../window-picture/parts.ts';
import { cellFields } from './cell-field.ts';
import {
  dividerDrag,
  firstPart,
  splitParams,
  splitStep,
  typedSplit,
  type DividerRef,
  type SnapState,
} from './divide.ts';
import type { GridEdit } from './state.ts';

/** Vzdálenost přichycení (px obrazovky, jako půdorys). */
const SNAP_PX = 10;
const NUM = /^[0-9.,]$/;

export interface Mouse {
  /** Bod v mm typu a v px obrazovky. */
  readonly at: Vec2;
  readonly px: Vec2;
  /** px obrazovky na mm. */
  readonly k: number;
  readonly alt: boolean;
}

export interface StageInput {
  readonly t: WindowType;
  readonly g: GridEdit;
  /** Pohled zvenku (zrcadlový). */
  readonly outside: boolean;
  /** Příkaz windowType.<name> nad typem; vrací, zda prošel. */
  readonly run: (name: 'splitPanel' | 'mergePanel' | 'setSplit', p: object) => boolean;
  /** Hláška uživateli (psané číslo, které se do pole nevejde). */
  readonly say: (text: string) => void;
}

/** Pomůcky nad obrázkem; `ghost` = kde nástroj pole rozdělí. */
export type StageView = PlaneDragView & {
  readonly ghost: { readonly panel: PicPanel; readonly at: Vec2 } | null;
};

export class GridController {
  private drag: PlaneDrag | null = null;
  private hover: { readonly panel: PicPanel; readonly pick: PlanePick } | null = null;
  private last: Mouse | null = null;
  private pick = 0;
  private typed = '';

  constructor(
    private readonly input: () => StageInput,
    private readonly redraw: () => void,
  ) {}

  get dragging() {
    return this.drag !== null;
  }

  private snap(): SnapState {
    return { tol: SNAP_PX / (this.last?.k || 1), pick: this.pick };
  }

  /** Myš nad polem: nástroj ukáže, kde pole rozdělí. */
  over(q: PicPanel, m: Mouse) {
    const { t, g } = this.input();
    if (g.tool === 'select' || this.drag) return;
    const { tool } = g;
    this.last = m;
    if (this.hover?.panel !== q) {
      this.typed = '';
      this.pick = 0;
      const pick = new PlanePick({
        snap: (at, free) => splitStep(t, q, tool, at, free ? null : this.snap()),
      });
      this.hover = { panel: q, pick };
    }
    if (!this.typed) this.hover.pick.move(m.at, m.alt);
    this.redraw();
  }

  leave() {
    if (!this.hover || this.typed) return;
    this.hover = null;
    this.redraw();
  }

  /** Klik do pole: Výběr ho vybere, nástroj ho v ukázaném místě rozdělí. */
  click(q: PicPanel, m: Mouse) {
    const { g } = this.input();
    if (this.drag) return;
    if (g.tool === 'select') return g.pick(q.path);
    this.over(q, m);
    if (this.hover) this.split(this.hover.pick.click(m.at, m.alt));
  }

  /** Rozdělí pole pod myší; první díl zůstane vybraný a nástroj zapnutý. */
  private split(at: Vec2) {
    const { t, g, run, say } = this.input();
    const q = this.hover?.panel;
    if (!q || g.tool === 'select') return;
    const p = splitParams(t, q, g.tool, at);
    if (!p) return say('Tak velký díl se do pole nevejde');
    if (run('splitPanel', p)) g.pick(firstPart(t, q.path, g.tool));
    this.typed = '';
    this.hover = null;
    this.redraw();
  }

  /** Stisk na sloupku, štulpu nebo příčce: začátek tahu. */
  grab(ref: DividerRef, m: Mouse) {
    this.drag?.key('Escape');
    this.pick = 0;
    this.last = m;
    const { t, g, outside, run } = this.input();
    const { path } = ref.split;
    const host = dividerDrag({
      t,
      ref,
      start: m.at,
      outside,
      snap: () => this.snap(),
      preview: (sizes) => g.setDraft(sizes && { path, sizes }),
      commit: (sizes) => void run('setSplit', { path, sizes }),
      refuse: (i, v) => void run('setSplit', cellFields(t, path)[i]?.params(v) ?? {}),
    });
    this.drag = new PlaneDrag(host, m.at, m.px);
  }

  move(m: Mouse) {
    if (!this.drag) return;
    this.last = m;
    this.drag.move(m.at, m.px, m.alt);
    this.settle();
  }

  up() {
    if (!this.drag) return;
    this.drag.up();
    this.settle();
  }

  private settle() {
    if (!this.drag?.active) this.drag = null;
    this.redraw();
  }

  /** Klávesa; true = zpracovaná (dál nejde – za oknem je půdorys). `field` = píše se do pole panelu. */
  key(k: string, field: boolean): boolean {
    if (this.drag) return this.dragKey(k);
    if (field) return false;
    const { g, run } = this.input();
    if (g.tool !== 'select') return this.toolKey(k);
    if (k !== 'Delete') return false;
    if (g.path.length) run('mergePanel', { path: g.path, part: true });
    return true;
  }

  private dragKey(k: string): boolean {
    if (k.toLowerCase() === 'c') this.cycle();
    else this.drag?.key(k);
    this.settle();
    return true;
  }

  private toolKey(k: string): boolean {
    if (k === 'Escape') this.escape();
    else if (!this.hover) return false;
    else if (NUM.test(k)) this.typed += k === ',' ? '.' : k;
    else if (k === 'Backspace') this.typed = this.typed.slice(0, -1);
    else if (k.toLowerCase() === 'c') this.cycle();
    else if (k === 'Enter') this.enter();
    else return k === 'Delete';
    this.redraw();
    return true;
  }

  private escape() {
    if (this.typed) this.typed = '';
    else {
      this.hover = null;
      this.input().g.setTool('select');
    }
  }

  private enter() {
    const { t, g, outside } = this.input();
    const v = Number(this.typed);
    if (!this.typed || !Number.isFinite(v) || !this.hover || g.tool === 'select') return;
    // Číslo platí přesně: nejmenší díl (50 mm) hlídá příkaz a řekne proč.
    this.split(typedSplit(t, this.hover.panel, g.tool, outside, v));
  }

  /** Další kandidát přichycení ve stejném bodě myši. */
  private cycle() {
    const m = this.last;
    if (!m) return;
    this.pick++;
    if (this.drag) this.drag.move(m.at, m.px, false);
    else this.hover?.pick.move(m.at, false);
  }

  /** Co se kreslí nad obrázkem: místo rozdělení, značka přichycení, vodítka a psané číslo. */
  view(): StageView {
    if (this.drag) return { ...this.drag.view(), ghost: null };
    const step = this.input().g.tool === 'select' ? null : (this.hover?.pick.view() ?? null);
    return {
      snap: step?.label ? { point: step.at, label: step.label } : null,
      guides: step?.guides ?? [],
      typed: this.typed || null,
      ghost: step && this.hover ? { panel: this.hover.panel, at: step.at } : null,
    };
  }

  /** Bod myši (kam se píše rozepsané číslo). */
  get cursor(): Vec2 | null {
    return this.last?.at ?? null;
  }
}
