// Počátek spárořezu dlažby v půdorysu (prvky stavby 9): ve vybrané místnosti s dlažbou je křížek
// na křížení spár u počátku mřížky; tažení ho posune s přichytáváním půdorysu (rohy, středy a osy stěn, otvory – krok B
// připomínek 2026-12-07; Alt volně) a řezy se hned přepočítají v náhledu. Uloží se příkazem
// covering.setOrigin jako posun vůči bodu zarovnání (základ 14).
import { add, roomTiling, sub, type Id, type SnapResult, type Vec2 } from '@bim-light/core';
import { snapLabel } from '../wall-chain.ts';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';

/** Zásah do křížku (px). */
const HIT_PX = 9;

interface FloorOrigin {
  readonly roomId: Id;
  readonly anchor: Vec2;
  readonly origin: Vec2;
}

/** Počátek spárořezu podlahy vybrané místnosti (podlaha: u = x, v = y půdorysu). */
export function floorOrigin(s: Session): FloorOrigin | null {
  const id = s.selection.singleRoom;
  const room = id ? s.model.rooms[id] : undefined;
  if (!room || room.storeyId !== s.view.storeyId) return null;
  const t = roomTiling(s.model, room).find((x) => x.originKey === 'floor');
  if (!t) return null;
  // Křížek leží na křížení spár (rozhodnutí uživatele 2026-12-07 / 1); bod zarovnání posunutý o týž odstup,
  // takže křížek − bod zarovnání = uložený posun počátku.
  const d = sub(t.layout.cross, t.layout.origin);
  return { roomId: room.id, anchor: add(t.layout.anchor, d), origin: t.layout.cross };
}

/** Křížek počátku: dvě úsečky o velikosti 12 px. */
function cross(s: Session, at: Vec2): [Vec2, Vec2][] {
  const d = s.viewport.px(12);
  return [
    [add(at, { x: -d, y: 0 }), add(at, { x: d, y: 0 })],
    [add(at, { x: 0, y: -d }), add(at, { x: 0, y: d })],
  ];
}

/** Přidá k překryvu nástroje značku počátku ve vybrané místnosti (bez tažení). */
export function withTileOrigin(s: Session, base: Overlay): Overlay {
  const o = floorOrigin(s);
  if (!o) return base;
  return {
    ...base,
    guides: [...(base.guides ?? []), ...cross(s, o.origin)],
    markers: [...(base.markers ?? []), o.origin],
  };
}

class TileOriginMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };
  private snap: SnapResult | null = null;
  readonly hint = 'Táhni počátek spárořezu dlažby – přichytí se na roh, střed stěny, osu otvoru; Alt volně.';

  constructor(
    private readonly s: Session,
    private readonly o: FloorOrigin,
    private readonly start: PointerInfo,
  ) {}

  private params() {
    const at = add(this.o.origin, this.vector);
    return { roomId: this.o.roomId, place: 'floor', offset: sub(at, this.o.anchor) };
  }

  move(p: PointerInfo) {
    const far = Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX;
    if (!this.dragging && far) this.dragging = true;
    if (!this.dragging) return;
    const target = add(this.o.origin, sub(p.world, this.start.world));
    this.snap = this.s.snap(target, { alt: p.alt });
    const free = p.alt || !this.snap.snap;
    const v = sub(free ? target : this.snap.point, this.o.origin);
    // Mimo přichycení po celých mm (uložený posun bez desetin), Alt přesně.
    this.vector = free && !p.alt ? { x: Math.round(v.x), y: Math.round(v.y) } : v;
  }

  up() {
    this.active = false;
    if (this.dragging && Math.hypot(this.vector.x, this.vector.y) > 0.5)
      this.s.run('covering.setOrigin', this.params());
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    const at = add(this.o.origin, this.vector);
    return {
      ...(this.dragging && { previewModel: this.s.editor.preview('covering.setOrigin', this.params()) }),
      guides: [...cross(this.s, at), ...(this.snap?.guides ?? [])],
      markers: [at],
      selected: [this.o.roomId],
      snap: this.snap?.snap ? { point: at, label: snapLabel(this.snap) } : null,
    };
  }
}

/** Stisk na křížku počátku vybrané místnosti → tažení; jinde nic. */
export function pressTileOrigin(s: Session, p: PointerInfo): Mode | null {
  const o = floorOrigin(s);
  if (!o) return null;
  const c = s.viewport.toScreen(o.origin);
  return Math.hypot(c.x - p.screen.x, c.y - p.screen.y) <= HIT_PX ? new TileOriginMode(s, o, p) : null;
}
