// Tažení popisky okna / dveří (pokyn uživatele 2026-11-30): klik na kroužek s označením vybere okno,
// tažení posune popisku (opening.setTagOffset, popiska jde dál s oknem). Jen když je popiska ve stylu vidět.
import { add, partVisible, roundTo, sub, tagGeometry, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';

/** Okno / dveře, jejichž kroužek popisky je pod kurzorem. */
export function windowTagUnder(s: Session, p: PointerInfo): Id | null {
  const d = s.model.display;
  const v = s.view;
  const show = { window: partVisible(d, v, 'window.tag'), door: partVisible(d, v, 'window.doorTag') };
  if (!show.window && !show.door) return null;
  for (const o of Object.values(s.model.openings)) {
    if (o.storeyId !== v.storeyId || !o.fill) continue;
    const t = s.model.windowTypes[o.fill.typeId];
    if (!t || !show[t.kind]) continue;
    const g = tagGeometry(s.model, o, v.scale, d.paperSizes);
    if (g && Math.hypot(p.world.x - g.center.x, p.world.y - g.center.y) <= g.r + s.viewport.px(3))
      return o.id;
  }
  return null;
}

class TagDragMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };
  readonly hint = 'Táhni popisku okna; jde dál s oknem. Výchozí místo vrátí info box.';

  constructor(
    private readonly s: Session,
    private readonly id: Id,
    private readonly start: PointerInfo,
  ) {}

  private offset(): Vec2 {
    const old = this.s.model.openings[this.id]?.fill?.tagOffset ?? { x: 0, y: 0 };
    return add(old, this.vector);
  }

  move(p: PointerInfo) {
    const far = Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX;
    if (!this.dragging && far) this.dragging = true;
    if (!this.dragging) return;
    const v = sub(p.world, this.start.world);
    this.vector = p.alt ? v : { x: roundTo(v.x), y: roundTo(v.y) };
  }

  up() {
    this.active = false;
    if (this.dragging && Math.hypot(this.vector.x, this.vector.y) > 0.5)
      this.s.run('opening.setTagOffset', { openingIds: [this.id], offset: this.offset() });
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    if (!this.dragging) return { selected: [this.id] };
    return {
      previewModel: this.s.editor.preview('opening.setTagOffset', {
        openingIds: [this.id],
        offset: this.offset(),
      }),
      lines: [[this.start.world, add(this.start.world, this.vector)]],
      selected: [this.id],
    };
  }
}

/** Stisk na kroužku popisky: vybere okno a vrátí režim tažení (nebo null). */
export function pressWindowTag(s: Session, p: PointerInfo): Mode | null {
  if (p.shift) return null;
  const id = windowTagUnder(s, p);
  if (!id) return null;
  s.selection.only('openingIds', [id]);
  return new TagDragMode(s, id, p);
}
