// Prodloužit (Shift+E) a Oříznout (Shift+T) – pravidla-interakce: Prodloužit a oříznout [R, 2026-11-29].
// Rychlý režim jako AutoCAD: hranice = všechny viditelné stěny (a trámy, 2D kresba) podlaží, bez výběru hranic.
// Upravit jde i 2D čára, oblouk, kružnice a řetězová čára (základ 22).
// Najetí na prvek ukáže výsledek (náhled modelu z jádra), klik ho provede, klikání pokračuje, Esc končí.
// Shift při najetí / kliknutí přepne Prodloužit ↔ Oříznout. Logika je celá v jádře (element.extend / trim).
// Nad 2D čárou se zvýrazní jen kus, který zmizí / přibude (připomínka uživatele 2026-12-16, trim-marks.ts).
import { selectableWallGeometry, wallsAt, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../../types.ts';
import { beamUnder } from '../select/beam-modes.ts';
import { draftUnder } from '../select/draft-modes.ts';
import { markModel, trimMarks } from '../draft-edit/trim-marks.ts';

export type ExtendTrimMode = 'extend' | 'trimElement';

const COMMAND: Readonly<Record<ExtendTrimMode, string>> = {
  extend: 'element.extend',
  trimElement: 'element.trim',
};

const HINT: Readonly<Record<ExtendTrimMode, string>> = {
  extend:
    'Prodloužit: klikni na stěnu, trám nebo 2D čáru u konce, který se má prodloužit k nejbližšímu prvku. ' +
    'Shift = Oříznout, Esc končí.',
  trimElement:
    'Oříznout: klikni na část stěny nebo 2D čáry, která se má odstranit (k nejbližším protínajícím prvkům). ' +
    'Shift = Prodloužit, Esc končí.',
};

/** Vysvětlení, když pod kurzorem nic nejde (hláška při kliknutí přijde z jádra). */
const NOTHING: Readonly<Record<ExtendTrimMode, string>> = {
  extend: 'Ve směru prvku není nic, k čemu by se prodloužil.',
  trimElement: 'Tady nejde oříznout – prvek tu nic neprotíná, nebo je kurzor v průsečíku.',
};

export class ExtendTrimTool implements Tool {
  private hover: { id: Id; at: Vec2; mode: ExtendTrimMode } | null = null;
  private result: Model | null = null;
  /** 2D čára pod kurzorem: náhled s kusy a jejich id ke zvýraznění (místo celé čáry a výsledku). */
  private marks: { model: Model; ids: Id[] } | null = null;

  constructor(
    private readonly s: Session,
    readonly id: ExtendTrimMode,
  ) {}

  private modeFor(shift: boolean): ExtendTrimMode {
    if (!shift) return this.id;
    return this.id === 'extend' ? 'trimElement' : 'extend';
  }

  hint(): string {
    const mode = this.hover?.mode ?? this.id;
    return this.hover && !this.result ? `${NOTHING[mode]} ${HINT[mode]}` : HINT[mode];
  }

  /** Stěna nebo trám pod kurzorem. */
  private under(p: PointerInfo): Id | null {
    const walls = wallsAt(selectableWallGeometry(this.s.model, this.s.view), p.world, this.s.viewport.px(6));
    return walls[0] ?? beamUnder(this.s, p) ?? draftUnder(this.s, p);
  }

  /** Hranice = viditelné stěny pohledu a trámy podlaží. */
  private boundaryIds(): Id[] {
    const walls = selectableWallGeometry(this.s.model, this.s.view).map((g) => g.wallId);
    const beams = Object.values(this.s.model.elements)
      .filter((e) => e.category === 'beam' && e.storeyId === this.s.storeyId)
      .map((e) => e.id);
    const drafts = Object.values(this.s.model.drafts)
      .filter((d) => d.owner.kind === 'storey' && d.owner.storeyId === this.s.storeyId)
      .map((d) => d.id);
    return [...walls, ...beams, ...drafts];
  }

  private params(id: Id, at: Vec2) {
    return { elementId: id, point: { x: at.x, y: at.y }, boundaryIds: this.boundaryIds() };
  }

  move(p: PointerInfo) {
    const id = this.under(p);
    const mode = this.modeFor(p.shift);
    this.hover = id ? { id, at: p.world, mode } : null;
    this.result = id ? this.s.editor.preview(COMMAND[mode], this.params(id, p.world)) : null;
    const cmd =
      id && this.s.model.drafts[id] ? { name: COMMAND[mode], params: this.params(id, p.world) } : null;
    const shapes = this.result && cmd ? trimMarks(this.s, cmd) : null;
    this.marks = id && shapes?.length ? markModel(this.s.model, id, shapes) : null;
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    const id = this.under(p);
    if (!id) return;
    this.s.run(COMMAND[this.modeFor(p.shift)], this.params(id, p.world));
    this.move(p);
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    if (!this.hover) return {};
    if (this.marks) return { hover: this.marks.ids, previewModel: this.marks.model };
    return { hover: [this.hover.id], ...(this.result && { previewModel: this.result }) };
  }

  tracker(): TrackerField[] | null {
    return null;
  }
}
