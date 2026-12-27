// Značka řezu A, B… v čele a v půdorysu výkresu kusu (připomínka uživatele 2026-12-27): klik na čáru nebo písmeno řez
// vybere, klik na šipku ho otočí, tah ho posune (přichycení ke středu kusu a přihrádek, Alt vypne, číslo a Enter =
// přesná poloha, Esc zruší). Model mění jen příkaz pieceDrawing.setCut.
import {
  drawPieceCuts,
  otherLook,
  pieceCutAt,
  pieceCutPlace,
  pieceCutPosition,
  snapPieceCut,
  type Id,
  type Model,
  type Primitive,
  type Section,
} from '@bim-light/core';
import { isNumberKey } from '../../../session/ui-state.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { KeyInfo, PointerInfo, TrackerField } from '../../types.ts';
import type { SectionOverlay } from '../prims.ts';
import type { SectionSpace } from '../space.ts';

/** Značka je malá a při oddálení se zmenšuje s výkresem: cíl drží aspoň tuhle vzdálenost kolem ní. */
const HIT_PX = 10;

/** Co klik na značku udělá – ve stavovém řádku už při najetí. */
export const CUT_HINT = {
  arrow: 'Klik otočí řez na druhou stranu, tah ho posune.',
  line: 'Klik vybere řez, tah ho posune. Klik na šipku ho otočí.',
};

const SNAP_PX = 8;

export const cutMarkAt = (sp: SectionSpace, p: PointerInfo['world']) =>
  pieceCutAt(sp.s.model, sp.sectionId, p, sp.px(HIT_PX));

export class CutMarkMode implements Mode {
  active = true;
  readonly hint =
    'Táhni řez na nové místo, nebo napiš polohu v mm a Enter. Alt vypne přichytávání, Esc zruší.';
  private moved = false;
  private at: number;
  private typed = '';
  private ghost: { at: number; model: Model; prims: Primitive[] } | null = null;

  constructor(
    private readonly sp: SectionSpace,
    private readonly cut: Section,
    private readonly part: 'arrow' | 'line',
    private readonly start: PointerInfo,
  ) {
    this.at = pieceCutPlace(sp.s.model, cut) ?? 0;
  }

  move(p: PointerInfo) {
    const { screen: a } = this.start;
    this.moved ||= Math.hypot(p.screen.x - a.x, p.screen.y - a.y) > DRAG_PX;
    const { s, sec } = this.sp;
    const at = this.moved && sec ? pieceCutPosition(s.model, sec, this.cut, p.world) : null;
    if (at !== null) this.at = snapPieceCut(s.model, this.cut, at, p.alt ? 0 : this.sp.px(SNAP_PX));
  }

  /** Puštění bez tahu = klik: šipka otočí směr, čára už je vybraná. */
  up() {
    this.active = false;
    if (this.moved) return this.finish();
    const look = this.part === 'arrow' && this.cut.piece ? otherLook(this.cut.piece) : null;
    if (look) this.sp.s.run('pieceDrawing.setCut', { sectionId: this.cut.id, look });
  }

  down(): boolean {
    return true;
  }

  private get target(): number {
    const n = Number(this.typed.replace(',', '.'));
    return this.typed && Number.isFinite(n) ? n : this.at;
  }

  private finish() {
    this.active = false;
    this.sp.s.run('pieceDrawing.setCut', { sectionId: this.cut.id, at: this.target });
  }

  key(k: KeyInfo): boolean {
    if (k.ctrl || !this.moved) return false;
    if (k.key === 'Enter') this.finish();
    else if (isNumberKey(k.key)) this.typed += k.key;
    else if (k.key === 'Backspace') this.typed = this.typed.slice(0, -1);
    else return false;
    return true;
  }

  escape() {
    this.active = false;
  }

  tracker(): TrackerField[] | null {
    if (!this.moved) return null;
    const value = this.typed ? `${this.typed}▏` : String(Math.round(this.at));
    return [{ label: 'Poloha řezu', value, active: true }];
  }

  /** Značka v nové poloze z modelu po zkušebním příkazu. */
  private preview(): Primitive[] {
    const { s, sectionId } = this.sp;
    const at = this.target;
    if (this.ghost?.at === at && this.ghost.model === s.model) return this.ghost.prims;
    const m = s.editor.preview('pieceDrawing.setCut', { sectionId: this.cut.id, at });
    const view = m?.sections[sectionId];
    const prims = m && view ? markOf(m, view, this.cut.id) : [];
    this.ghost = { at, model: s.model, prims };
    return prims;
  }

  overlay(): SectionOverlay {
    return this.moved ? { prims: this.preview() } : {};
  }
}

const markOf = (m: Model, view: Section, id: Id) =>
  drawPieceCuts(m, view).find((x) => x.cutId === id)?.prims ?? [];
