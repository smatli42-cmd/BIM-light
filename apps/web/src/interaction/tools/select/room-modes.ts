// Výběr místnosti nástrojem Výběr (prvky stavby 9; jako tag v Revitu): místnost se vybere jen za popisku
// (razítko), plocha uvnitř obrysu ji nevybírá (pokyn uživatele 2026-12-13); tažení posune jen razítko
// (obrys se počítá ze stěn, ty stojí – základ 25).
import {
  add,
  faceAt,
  floorDividerAt,
  floorPartAt,
  floorPlanParts,
  roomFaces,
  roomsAt,
  roomStampsAt,
  roundTo,
  stampCenter,
  sub,
  type Id,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { flatsOn } from '../../../session/elevation-tools.ts';
import {
  clickPart,
  removeSelectedDivider,
  selectDivider,
  selectedParts,
  unmergeSelected,
} from '../../../ui/room-elevation/part-actions.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { outlineUnder } from './slab-modes.ts';

/** Razítko místnosti pod kurzorem (je nad deskami). */
export function stampUnder(s: Session, p: PointerInfo): Id | null {
  if (s.screen.isolate || !s.filter.rooms) return null;
  return roomStampsAt(s.model, s.view, p.world, s.viewport.px(3))[0] ?? null;
}

/** Vybraná místnost, je-li klik v ní u líce stěny (přepis zón povrchů jedné stěny, prvky stavby 9). */
export function roomFaceUnder(s: Session, p: PointerInfo): Id | null {
  const id = s.selection.singleRoom;
  const room = id ? s.model.rooms[id] : undefined;
  if (!id || !room || s.screen.isolate || !s.filter.rooms) return null;
  const inside = roomsAt(s.model, s.view, p.world).includes(id);
  return inside && faceAt(s.model, room, p.world, s.viewport.px(12)) ? id : null;
}

/**
 * Díl nebo dělicí čára podlahy vybrané místnosti pod kurzorem (D3b, přepínač `d3b`; jako díl ve výkresu
 * obkladu): klik vybere, Shift přidá díl. Vrací true, když klik vyřídil.
 */
export function pressFloorPart(s: Session, p: PointerInfo): boolean {
  const id = s.selection.singleRoom;
  const room = id ? s.model.rooms[id] : undefined;
  if (!flatsOn() || !room || s.screen.isolate || !s.filter.rooms) return false;
  const line = floorDividerAt(s.model, room, p.world, s.viewport.px(5));
  if (line) return (selectDivider(s, line), true);
  const part = floorPartAt(s.model, room, p.world);
  if (!part) return false;
  // Štětec patří oknu výkresu obkladu – v půdorysu klik jen vybírá.
  clickPart(s, part, p.shift, false);
  return true;
}

/**
 * Delete s vybraným dílem nebo čárou podlahy (D3b): smaže čáru / zruší dělení dílů, místnost zůstane
 * (jako Delete ve výkresu obkladu). False = nic takového vybraného není.
 */
export function deleteFloorPick(s: Session): boolean {
  if (!s.selection.flat) return false;
  if (!removeSelectedDivider(s) && selectedParts(s)) unmergeSelected(s);
  return true;
}

/** Plošný prvek pod kurzorem pro kartu prvku: razítko místnosti, otvor v desce, nábytek nebo deska. */
export const flatUnder = (s: Session, p: PointerInfo): Id | null =>
  stampUnder(s, p) ?? outlineUnder(s, p)?.id ?? null;

/** Stisk na místnosti: klik vybere (Shift přidá / ubere), tažení posune razítko. */
export class PressRoomMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };
  readonly hint = 'Táhni razítko místnosti; obrys se počítá ze stěn.';

  constructor(
    private readonly s: Session,
    private readonly id: Id,
    private readonly start: PointerInfo,
  ) {}

  private target(): Vec2 | null {
    const r = this.s.model.rooms[this.id];
    return r ? add(stampCenter(r), this.vector) : null;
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
    const at = this.target();
    if (this.dragging && at && Math.hypot(this.vector.x, this.vector.y) > 0.5)
      this.s.run('room.update', { roomId: this.id, stampAt: at });
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    const at = this.target();
    if (!this.dragging || !at) return { selected: [this.id] };
    return {
      previewModel: this.s.editor.preview('room.update', { roomId: this.id, stampAt: at }),
      lines: [[this.start.world, add(this.start.world, this.vector)]],
      selected: [this.id],
    };
  }
}

/**
 * Vybere místnost (Shift = přidat / ubrat) a vrátí režim tažení razítka. Klik u líce stěny ve vybrané
 * místnosti vybere líc (přepis zón povrchů jedné stěny, prvky stavby 9).
 */
export function pressRoom(s: Session, id: Id, p: PointerInfo): Mode | null {
  if (p.shift) {
    s.selection.toggle('roomIds', id);
    return null;
  }
  const room = s.model.rooms[id];
  const face =
    room && s.selection.singleRoom === id ? faceAt(s.model, room, p.world, s.viewport.px(12)) : null;
  if (!s.selection.rooms.includes(id)) s.selection.only('roomIds', [id]);
  s.selection.face = face ? { roomId: id, wallId: face.wallId, side: face.side } : null;
  s.selection.flat = null;
  return face ? null : new PressRoomMode(s, id, p);
}

/** Zvýraznění vybraného líce stěny v místnosti. */
export function faceOverlay(s: Session): Overlay {
  const f = s.selection.face;
  const room = f && s.model.rooms[f.roomId];
  const parts = floorOverlay(s);
  if (parts) return parts;
  if (!f || !room) return {};
  const lines = roomFaces(s.model, room)
    .filter((x) => x.wallId === f.wallId && x.side === f.side)
    .flatMap((x) => x.points.slice(1).map((b, i) => [x.points[i] as Vec2, b] as const));
  return { lines, markers: lines.flatMap(([a, b]) => [a, b]) };
}

/** Zvýraznění vybraných dílů podlahy v půdorysu (obrysy políček, D3b). */
function floorOverlay(s: Session): Overlay | null {
  const x = selectedParts(s);
  const room = x?.face.surface === 'floor' ? s.model.rooms[x.face.roomId] : undefined;
  if (!x || !room) return null;
  const lines = floorPlanParts(s.model, room)
    .filter((p) => x.ids.includes(p.part.id))
    .flatMap((p) => p.rings.flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length] as Vec2] as const)));
  return { lines };
}
