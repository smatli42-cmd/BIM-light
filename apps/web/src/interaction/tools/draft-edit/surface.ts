// Úpravy 2D kresby na ploše mimo půdorys (okno řezu, papír výkresu a razítka; ED1): plocha si drží jeden
// SurfaceEdit, předá mu události myši a kláves a nakreslí jeho náhled (kresbu, kterou úprava změní, body
// a pomocné čáry). Motor je stejný jako v půdorysu (engine.ts) – hlídač tools/kresleni-plochy.test.mjs.
import type { DraftItem, Id, Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { KeyInfo, TrackerField } from '../../types.ts';
import { DraftEditEngine, type EditHost } from './engine.ts';
import { changedDrafts, editLines } from './paint.ts';
import { isDraftEditTool } from './toolset.ts';
import { trimMarks, withMarks } from './trim-marks.ts';

/** Plocha, na které se naposledy hýbala myš s úpravou (nápověda ve spodní liště patří jí, ne půdorysu). */
let active: (() => string | null) | null = null;

/** Nápověda úpravy z plochy mimo půdorys; null = myš je v půdorysu. */
export const surfaceHint = (): string | null => active?.() ?? null;
/** Myš se vrátila do půdorysu. */
export const leaveSurface = () => {
  active = null;
};

export class SurfaceEdit {
  private engine: DraftEditEngine | null = null;
  private toolRef: unknown = null;
  /**
   * Položka pod kurzorem ve Výběru (zvýraznění před klikem, AutoCAD rollover; standard ručního kreslení 2.14,
   * pokyn uživatele 2026-12-15). V úpravách zvýrazňuje motor úprav sám (marked).
   */
  rollover: Id | null = null;
  /** Nástroj, ve kterém se rollover zjistil (po změně nástroje staré zvýraznění nesvítí). */
  private rolloverTool: unknown = null;
  /** Místo posledního stisku (dvojklik přijde po dvou stiscích bez pohybu, kdy rollover nesvítí). */
  private pressedAt: Vec2 | null = null;

  constructor(
    private readonly s: Session,
    private readonly host: () => EditHost,
  ) {}

  /** Motor aktivní úpravy (nový při každém novém nástroji); null = nástroj není úprava kresby. */
  get tool(): DraftEditEngine | null {
    const id = this.s.tool.id;
    if (!isDraftEditTool(id)) return (this.engine = null);
    if (!this.engine || this.toolRef !== this.s.tool) {
      this.toolRef = this.s.tool;
      this.engine = new DraftEditEngine(this.host(), id);
    }
    return this.engine;
  }

  down(p: Vec2, button: number, shift: boolean, alt: boolean): boolean {
    this.rollover = null;
    this.pressedAt = p;
    const t = this.tool;
    if (!t) return false;
    t.down(p, button, shift, alt);
    this.s.changed();
    return true;
  }

  up(): boolean {
    const t = this.tool;
    if (!t) return false;
    t.up();
    this.s.changed();
    return true;
  }

  move(p: Vec2, shift: boolean, alt: boolean): boolean {
    const t = this.tool;
    // Ve Výběru se jen zvýrazní položka pod kurzorem; událost jde dál (false).
    if (!t) {
      this.pressedAt = null;
      this.rolloverTool = this.s.tool;
      this.rollover = rolloverOn(this.s) ? this.host().pick(p) : null;
      return false;
    }
    active = () => this.hint;
    t.move(p, shift, alt);
    return true;
  }

  /**
   * Položka pod kurzorem pro dvojklik ve Výběru (kóta 2D › pole čísla, standard 2.21): zvýrazněná, jinak ta pod
   * místem posledního stisku – stisk zvýraznění zhasne a mezi kliky dvojkliku se myš nepohne
   * (chyba uživatele 2026-12-17).
   */
  underPointer(): Id | null {
    if (this.rollover) return this.rollover;
    return this.pressedAt && rolloverOn(this.s) ? this.host().pick(this.pressedAt) : null;
  }

  /** Myš opustila plochu: zvýraznění pod kurzorem zhasne (standard 2.14). */
  leave(): boolean {
    const had = this.rollover !== null;
    this.rollover = null;
    this.pressedAt = null;
    return had;
  }

  key(k: KeyInfo): boolean {
    const t = this.tool;
    if (!t) return false;
    const done = k.key === 'Escape' ? t.escape() : t.key(k);
    if (done) this.s.changed();
    return done;
  }

  /** Náhled: zvýrazněná vybraná kresba a kresba změněná úpravou, zadané body, pomocné čáry, bod kurzoru se značkou přichycení. */
  preview(): {
    /** Zvýrazněná kresba: pod kurzorem a vybraná kliky (standard 2.14). */
    marked: DraftItem[];
    /** Kresba změněná úpravou (náhled). */
    drafts: DraftItem[];
    markers: Vec2[];
    lines: [Vec2, Vec2][];
    cur: Vec2 | null;
    label: string | null;
  } | null {
    const t = this.tool;
    if (!t) return this.rolloverPreview();
    const marked = t.marked().flatMap((id) => this.s.model.drafts[id] ?? []);
    // Oříznout / Prodloužit: zvýrazní se jen kus, který zmizí nebo přibude (trim-marks.ts).
    const marks = trimMarks(this.s, t.pending());
    return {
      marked: marks ? withMarks(marked, t.hover, marks) : marked,
      drafts: marks ? [] : changedDrafts(this.s.model, t.preview()),
      markers: t.inputs.map((i) => i.point),
      lines: editLines(t),
      cur: t.cur,
      label: t.snapLabel,
    };
  }

  /** Zvýrazněná položka pod kurzorem ve Výběru (bez bodů a pomocných čar). */
  private rolloverPreview() {
    const same = this.rolloverTool === this.s.tool;
    const d = same && this.rollover && rolloverOn(this.s) ? this.s.model.drafts[this.rollover] : undefined;
    return d ? { marked: [d], drafts: [], markers: [], lines: [], cur: null, label: null } : null;
  }

  get hint(): string | null {
    return this.tool?.hint() ?? null;
  }

  tracker(): TrackerField[] | null {
    return this.tool?.tracker() ?? null;
  }
}

/** Zvýraznění pod kurzorem platí ve Výběru. */
function rolloverOn(s: Session): boolean {
  return s.tool.id === 'select';
}
