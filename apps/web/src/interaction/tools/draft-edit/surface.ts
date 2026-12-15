// Úpravy 2D kresby na ploše mimo půdorys (okno řezu, papír výkresu a razítka; ED1): plocha si drží jeden
// SurfaceEdit, předá mu události myši a kláves a nakreslí jeho náhled (kresbu, kterou úprava změní, body
// a pomocné čáry). Motor je stejný jako v půdorysu (engine.ts) – hlídač tools/kresleni-plochy.test.mjs.
import type { DraftItem, Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { KeyInfo, TrackerField } from '../../types.ts';
import { DraftEditEngine, type EditHost } from './engine.ts';
import { changedDrafts, editLines } from './paint.ts';
import { isDraftEditTool } from './toolset.ts';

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
    if (!t) return false;
    active = () => this.hint;
    t.move(p, shift, alt);
    return true;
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
    drafts: DraftItem[];
    markers: Vec2[];
    lines: [Vec2, Vec2][];
    cur: Vec2 | null;
    label: string | null;
  } | null {
    const t = this.tool;
    if (!t) return null;
    const changed = changedDrafts(this.s.model, t.preview());
    const marked = t.marked().flatMap((id) => this.s.model.drafts[id] ?? []);
    return {
      drafts: [...marked, ...changed],
      markers: t.inputs.map((i) => i.point),
      lines: editLines(t),
      cur: t.cur,
      label: t.snapLabel,
    };
  }

  get hint(): string | null {
    return this.tool?.hint() ?? null;
  }

  tracker(): TrackerField[] | null {
    return this.tool?.tracker() ?? null;
  }
}
