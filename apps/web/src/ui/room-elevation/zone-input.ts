// Zóny povrchů v okně výkresu obkladu (návrh pohled-steny-edit): klik do pásu vybere zónu (nebo ji obarví
// štětcem), tažení hranice nastaví výšku obkladu – přichycení k celým řadám, otvorům a výškám jiných stěn
// (jádro `faceZoneBoundaries`), Alt bez přichycení po 1 mm. Po puštění jeden příkaz covering.setZone = jeden
// krok Zpět. Rozsah: celá místnost (výchozí) nebo stěna, Ctrl obrátí (`zoneTarget` v jádře).
import {
  COVERING_KIND_PLACES,
  elevationZoneAt,
  faceZoneBoundaries,
  nearestZoneSnap,
  zoneTarget,
  type ElevationZone,
  type ElevationZoneHit,
  type Id,
  type Model,
  type Vec2,
  type ZoneBoundary,
  type ZoneSnap,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { scopeOf } from '../../session/elevation-edit.ts';
import type { Session } from '../../session/session.ts';

/** Zásah do hranice (px) a dosah přichycení (px). */
const EDGE_PX = 5;
const SNAP_PX = 8;
const DRAG_PX = 3;
const PLACE = { floor: 'podlahu', ceiling: 'strop' } as const;

interface Drag {
  readonly zone: ElevationZone;
  readonly bound: ZoneBoundary;
  readonly start: Vec2;
  readonly ctrl: boolean;
}

export class ZoneInput {
  private drag: Drag | null = null;
  private moved = false;
  /** Výška hranice během tahu a výška, ke které se přichytila. */
  v = 0;
  snap: ZoneSnap | null = null;
  private last: { base: Model; key: string; model: Model | null } | null = null;

  constructor(
    private readonly s: Session,
    private readonly id: string,
    private readonly view: Viewport,
  ) {}

  hit(screen: Vec2): ElevationZoneHit | null {
    return elevationZoneAt(this.s.model, this.id, this.view.toWorld(screen), EDGE_PX / this.view.s);
  }

  /** Tažená zóna (pro náhled ve výkresu). */
  get dragged(): ElevationZone | null {
    return this.drag && this.moved ? this.drag.zone : null;
  }

  /** Stisk na hranici zóny začne tažení výšky; vrátí true, když ho převzal. */
  down(screen: Vec2, ctrl: boolean): boolean {
    const h = this.hit(screen);
    const z = h?.boundary ? h.zone : null;
    const room = z && this.s.model.rooms[z.roomId];
    if (!z || !room || !z.wallId || !z.side) return false;
    const bound = faceZoneBoundaries(this.s.model, room, z.wallId, z.side).find((b) => b.index === z.index);
    if (!bound) return false;
    this.drag = { zone: z, bound, start: screen, ctrl };
    this.moved = false;
    this.v = bound.top;
    this.snap = null;
    return true;
  }

  move(screen: Vec2, alt: boolean): boolean {
    const d = this.drag;
    if (!d) return false;
    if (Math.abs(screen.y - d.start.y) > DRAG_PX) this.moved = true;
    if (!this.moved) return true;
    const raw = d.bound.top - (screen.y - d.start.y) / this.view.s;
    const v = Math.min(d.bound.max, Math.max(d.bound.min, raw));
    this.snap =
      this.s.elevationEdit.snap && !alt ? nearestZoneSnap(d.bound.snaps, v, SNAP_PX / this.view.s) : null;
    this.v = this.snap ? this.snap.v : Math.round(v);
    return true;
  }

  private params(d: Drag) {
    const z = d.zone;
    const room = this.s.model.rooms[z.roomId];
    const where =
      room && z.wallId && z.side
        ? zoneTarget(room, z.wallId, z.side, scopeOf(this.s.elevationEdit, d.ctrl))
        : {};
    return { roomId: z.roomId, ...where, index: z.index, top: this.v };
  }

  /** Puštění: po tahu jeden příkaz covering.setZone; bez tahu je to klik (výběr / štětec) na zónu pod hranicí. */
  up() {
    const d = this.drag;
    if (d && this.moved && Math.abs(this.v - d.bound.top) > 0.5)
      this.s.run('covering.setZone', this.params(d));
    else if (d && !this.moved) this.click(d.start, d.ctrl);
    this.drag = null;
    this.moved = false;
    this.last = null;
  }

  /** Esc: tah hranice se zruší bez zápisu. */
  cancel() {
    this.drag = null;
    this.moved = false;
    this.last = null;
  }

  get active(): boolean {
    return !!this.drag;
  }

  /** Zkušební model během tahu (stejná výška nad stejným modelem = tentýž náhled). */
  previewModel(): Model | null {
    const d = this.drag;
    if (!d || !this.moved) return null;
    const params = this.params(d);
    const key = JSON.stringify(params);
    const base = this.s.model;
    if (this.last?.base === base && this.last.key === key) return this.last.model;
    const model = this.s.editor.preview('covering.setZone', params);
    this.last = { base, key, model };
    return model;
  }

  /** Klik do pásu: se štětcem ho obarví, jinak vybere místnost, líc a zónu (info box › Povrchy). */
  click(screen: Vec2, ctrl: boolean) {
    const z = this.hit(screen)?.zone;
    if (!z) return;
    const brush = this.s.elevationEdit.brush;
    if (brush !== undefined) this.paint(z, brush, ctrl);
    this.select(z);
  }

  /** Obarví zónu typem (štětec, přetažení typu z palety). */
  paint(z: ElevationZone, typeId: Id | null, ctrl: boolean) {
    if (z.place !== 'wall') {
      // Paleta nabízí typy stěn; na podlahu / strop jen ty, které tam patří (malba ne na podlahu).
      const type = typeId ? this.s.model.coveringTypes[typeId] : undefined;
      if (type && !COVERING_KIND_PLACES[type.kind].includes(z.place))
        return this.s.toast(`Typ „${type.name}“ na ${PLACE[z.place]} nepatří`, 'bad');
      this.s.run('covering.assign', { roomId: z.roomId, place: z.place, typeId });
      return;
    }
    const room = this.s.model.rooms[z.roomId];
    if (!room || !z.wallId || !z.side) return;
    const where = zoneTarget(room, z.wallId, z.side, scopeOf(this.s.elevationEdit, ctrl));
    this.s.run('covering.setZone', { roomId: z.roomId, ...where, index: z.index, typeId });
  }

  /** Obarví zónu v bodě obrazovky (puštění typu z palety); vrátí, zda zasáhl. */
  paintAt(screen: Vec2, typeId: Id | null, ctrl: boolean): boolean {
    const z = this.hit(screen)?.zone;
    if (z) this.paint(z, typeId, ctrl);
    return !!z;
  }

  private select(z: ElevationZone) {
    const s = this.s;
    s.selection.only('roomIds', [z.roomId]);
    s.selection.face =
      z.wallId && z.side ? { roomId: z.roomId, wallId: z.wallId, side: z.side, zone: z.index } : null;
    s.changed();
  }

  /** Kurzor nad hranicí zóny: svislé tažení; se štětcem ukazovátko. */
  cursor(screen: Vec2 | null): string | null {
    if (this.drag) return 'ns-resize';
    const h = screen && this.hit(screen);
    if (h?.boundary) return 'ns-resize';
    if (h && this.s.elevationEdit.brush !== undefined) return 'copy';
    return null;
  }
}
