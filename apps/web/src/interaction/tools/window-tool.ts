// Nástroj Okno / Dveře (katalog okna-dveře 21; základ 20: popíše jen své kroky). Klik na stěnu vloží
// okno / dveře zvoleného typu (nebo šablony) se středem pod kurzorem; přichytává se jako Otvor (střed
// stěny, líc v rohu, otvory; Alt vypne). Strana otvírání = strana stěny, na které je kurzor; mezerník
// obrátí levé / pravé. Dočasné kóty k sousedům v trackeru.
import {
  centerOf,
  formatLength,
  hostAt,
  openingOutline,
  openingTempDimensions,
  snapOpening,
  stationAt,
  wallSection,
  type Id,
  type Model,
  type Opening,
  type OpeningSide,
  type WindowKind,
} from '@bim-light/core';
import { missedWall } from './missed-wall.ts';
import { refusedField } from './opening-refusal.ts';
import type { Session } from '../../session/session.ts';
import { SNAP_PX } from '../../session/session.ts';
import { modelStep } from '../../session/snap-cache.ts';
import { choiceSize, placedChoice, windowUi } from '../../session/window-state.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

interface Place {
  readonly wallId: Id;
  readonly offset: number;
  readonly openSide: OpeningSide;
  readonly label: string | null;
}

const NAMES = { window: 'okno', door: 'dveře' } as const;

export class WindowTool implements Tool {
  readonly id: 'window' | 'door';
  private at: Place | null = null;

  constructor(
    private readonly s: Session,
    private readonly kind: WindowKind,
  ) {
    this.id = kind;
  }

  hint(): string {
    return `Klikni na stěnu: vloží se ${NAMES[this.kind]} (typ v info boxu). Otvírá se na stranu kurzoru, mezerník obrátí levé / pravé, Alt vypne přichytávání. Esc ukončí.`;
  }

  private params(p: Place) {
    const u = windowUi(this.s);
    return {
      wallId: p.wallId,
      offset: p.offset,
      ...placedChoice(this.s, this.kind),
      openSide: p.openSide,
      mirror: u.mirror,
      status: this.s.options.newStatus,
      ...(this.kind === 'window' && u.sill !== null ? { sill: u.sill } : {}),
    };
  }

  private place(p: PointerInfo): Place | null {
    const s = this.s;
    const hit = hostAt(s.model, s.storeyId, p.world, undefined, s.viewport.px(6));
    if (!hit) return null;
    const w = choiceSize(s, this.kind).width;
    const snap = p.alt
      ? { offset: hit.s - w / 2, label: null }
      : snapOpening(s.model, hit.wall.id, hit.s, w, s.viewport.px(SNAP_PX), undefined, modelStep(s));
    // Strana kurzoru: líc s offsetem na téže straně osy stěny jako kurzor.
    const st = stationAt(hit.wall.path, hit.s);
    const off = (p.world.x - st.point.x) * st.normal.x + (p.world.y - st.point.y) * st.normal.y;
    const f = wallSection(s.model, hit.wall).faces;
    const openSide: OpeningSide = off - f.axis >= 0 === f.ref >= f.opp ? 'ref' : 'opp';
    return { wallId: hit.wall.id, offset: snap.offset, openSide, label: snap.label };
  }

  private preview(): { model: Model; opening: Opening } | null {
    if (!this.at) return null;
    const m = this.s.editor.preview('window.place', this.params(this.at));
    const o = m && Object.values(m.openings).find((x) => !this.s.model.openings[x.id]);
    return m && o ? { model: m, opening: o } : null;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    this.at = this.place(p);
    if (!this.at) return missedWall(this.s, NAMES[this.kind]);
    const chosen = placedChoice(this.s, this.kind);
    const r = this.s.run('window.place', this.params(this.at));
    // Šablona se zkopírovala do projektu jako typ: další kliky vkládají ten typ.
    const typeId = r.ok ? r.created[1] : undefined;
    if (typeId)
      windowUi(this.s).choice[this.kind] =
        'template' in chosen ? { typeId, from: chosen.template } : { typeId };
  }

  move(p: PointerInfo) {
    this.at = this.place(p);
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    const u = windowUi(this.s);
    u.mirror = !u.mirror;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const pv = this.preview();
    if (!pv) return {};
    const snap = this.at?.label ? { point: centerOf(pv.model, pv.opening), label: this.at.label } : null;
    return { previewModel: pv.model, ghosts: [openingOutline(pv.model, pv.opening)], snap };
  }

  tracker(): readonly TrackerField[] | null {
    const pv = this.preview();
    const d = choiceSize(this.s, this.kind);
    const fields: TrackerField[] = [
      { label: NAMES[this.kind], value: `${d.width} × ${d.height}`, active: false },
    ];
    if (!pv) return this.at ? [...fields, refusedField(this.s, 'window.place', this.params(this.at))] : null;
    for (const t of openingTempDimensions(pv.model, pv.opening.id, 'ref'))
      fields.push({
        label: t.own.face === 'start' ? 'Odstup – začátek' : 'Odstup – konec',
        value: formatLength(t.value),
        active: false,
      });
    return fields;
  }
}
