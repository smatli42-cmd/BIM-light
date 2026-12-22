// Tažení popisky okna / dveří (pokyn uživatele 2026-11-30): klik na kroužek s označením vybere okno,
// tažení posune popisku (opening.setTagOffset, popiska jde dál s oknem). Jen když je popiska ve stylu vidět.
import {
  add,
  categoryState,
  onRoofWindowLabel,
  openingLabel,
  partVisible,
  resolveGraphics,
  roundTo,
  slabOpeningFacts,
  sub,
  tagSpot,
  type Id,
  type OpeningLabel,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';

/** Je bod na popisce (`near` mm kolem ní)? Kolečko podle poloměru, jiný tvar podle obdélníků jeho ploch. */
export function onLabel(l: Pick<OpeningLabel, 'layout'>, p: Vec2, near: number): boolean {
  const { center, radius, areas } = l.layout;
  if (radius !== null && Math.hypot(p.x - center.x, p.y - center.y) <= radius + near) return true;
  const inside = (vs: number[], v: number) => v >= Math.min(...vs) - near && v <= Math.max(...vs) + near;
  return areas.slice(radius === null ? 0 : 1).some(
    (a) =>
      inside(
        a.map((q) => q.x),
        p.x,
      ) &&
      inside(
        a.map((q) => q.y),
        p.y,
      ),
  );
}

/** Okno / dveře, jejichž kroužek popisky je pod kurzorem. */
export function windowTagUnder(s: Session, p: PointerInfo): Id | null {
  const d = s.model.display;
  const v = s.view;
  const show = { window: partVisible(d, v, 'window.tag'), door: partVisible(d, v, 'door.tag') };
  if (!show.window && !show.door) return null;
  for (const o of Object.values(s.model.openings)) {
    if (o.storeyId !== v.storeyId || !o.fill) continue;
    const t = s.model.windowTypes[o.fill.typeId];
    if (!t || !show[t.kind]) continue;
    const l = openingLabel(s.model, o, tagSpot(t.kind), v.scale);
    if (l && onLabel(l, p.world, s.viewport.px(3))) return o.id;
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
    const { openings, slabOpenings } = this.s.model;
    const old = (openings[this.id] ?? slabOpenings[this.id])?.fill?.tagOffset ?? { x: 0, y: 0 };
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

/** Střešní okno, jehož popis (označení, rozměr, výška spodní hrany) je pod kurzorem. */
function roofLabelUnder(s: Session, p: PointerInfo): Id | null {
  const v = s.view;
  const d = s.model.display;
  if (!categoryState(d, v, 'opening').visible || !partVisible(d, v, 'roofWindow.label')) return null;
  const near = s.viewport.px(3);
  const hit = Object.values(s.model.slabOpenings).find(
    (o) =>
      o.roofPlace &&
      o.storeyId === v.storeyId &&
      o.variant.kind === 'main' &&
      resolveGraphics(d, v, slabOpeningFacts(o)).effect.visible &&
      onRoofWindowLabel(s.model, o, v.scale, p.world, near),
  );
  return hit?.id ?? null;
}

/** Stisk na kroužku popisky: vybere okno a vrátí režim tažení (nebo null). */
export function pressWindowTag(s: Session, p: PointerInfo): Mode | null {
  if (p.shift) return null;
  const id = windowTagUnder(s, p);
  const roof = id ? null : roofLabelUnder(s, p);
  const hit = id ?? roof;
  if (!hit) return null;
  s.selection.only(roof ? 'slabOpeningIds' : 'openingIds', [hit]);
  return new TagDragMode(s, hit, p);
}
