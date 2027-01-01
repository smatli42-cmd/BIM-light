// Výběr a úpravy desky, otvoru v desce a střechy nástrojem Výběr (D2, D3; základ 25 – pohne se jen vybraný
// prvek, stěny stojí): klik vybere, tažení posune výběr, uzel obrysu se táhne nebo klikne na nové místo.
import {
  add,
  findRoof,
  findSlab,
  roundTo,
  slabEdgeIndexAt,
  sub,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { dragSelection, isMixed } from '../../../session/move-selection.ts';
import type { Session } from '../../../session/session.ts';
import { DRAG_PX, type Mode } from '../../mode.ts';
import { deltaFields, trackerMm } from '../../tracker-fields.ts';
import type { Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag, typedText } from './click-or-drag.ts';
import { setSlabEdge } from '../../../session/slab-edge.ts';
import { pickRoofEdge } from './roof-edge.ts';
import { CABINET_OPS } from './cabinet-ops.ts';
import { BEAM_BOX_OPS } from './beam-box-ops.ts';
import { CEILING_OPS } from './ceiling-ops.ts';
import { LEVEL_OPS } from './level-ops.ts';
import { ITEM_OPS } from './item-ops.ts';
import { SYMBOL_OPS } from './symbol-ops.ts';
import { DRAIN_OPS } from './drain-ops.ts';
import { ELECTRO_OPS } from './electro-ops.ts';
import { FOOTING_OPS } from './footing-ops.ts';
import { WORKTOP_OPS } from './worktop-ops.ts';
import { RAILING_OPS } from './railing-ops.ts';
import { stairGripCommand, stairGripFrom, stairGripPoints } from './stair-grips.ts';

/** Deska, otvor v desce, nebo střecha (obrys v půdorysu). */
export type OutlineKind =
  | 'slab'
  | 'hole'
  | 'roof'
  | 'stair'
  | 'railing'
  | 'cabinet'
  | 'item'
  | 'worktop'
  | 'electro'
  | 'drain'
  | 'symbol'
  | 'footing'
  | 'ceiling'
  | 'beamBox'
  | 'ceilingLevel';

/** Co se s deskou a otvorem dělá jinak: výběr, příkazy posunu a bodu obrysu, obrys. */
const OPS = {
  slab: {
    ids: (s: Session) => s.selection.slabs,
    select: (s: Session, id: Id) => s.selection.only('slabIds', [id]),
    toggle: (s: Session, id: Id) => s.selection.toggle('slabIds', id),
    move: (s: Session, ids: Id[], vector: Vec2, preview: boolean) =>
      preview
        ? s.editor.preview('slab.move', { slabIds: ids, vector })
        : (s.run('slab.move', { slabIds: ids, vector }), null),
    vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) =>
      preview
        ? s.editor.preview('slab.moveVertex', { slabId: id, index, point })
        : (s.run('slab.moveVertex', { slabId: id, index, point }), null),
    outline: (m: Model, id: Id) => findSlab(m, id)?.outline ?? [],
  },
  hole: {
    ids: (s: Session) => s.selection.slabOpenings,
    select: (s: Session, id: Id) => s.selection.only('slabOpeningIds', [id]),
    toggle: (s: Session, id: Id) => s.selection.toggle('slabOpeningIds', id),
    move: (s: Session, ids: Id[], vector: Vec2, preview: boolean) =>
      preview
        ? s.editor.preview('slabOpening.move', { openingIds: ids, vector })
        : (s.run('slabOpening.move', { openingIds: ids, vector }), null),
    vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) =>
      preview
        ? s.editor.preview('slabOpening.moveVertex', { openingId: id, index, point })
        : (s.run('slabOpening.moveVertex', { openingId: id, index, point }), null),
    outline: (m: Model, id: Id) => m.slabOpenings[id]?.outline ?? [],
  },
  // Střecha: klik vybere, tažení posune, uzel obrysu ref. čáry se táhne (roof.moveVertex).
  roof: {
    ids: (s: Session) => s.selection.roofs,
    select: (s: Session, id: Id) => s.selection.only('roofIds', [id]),
    toggle: (s: Session, id: Id) => s.selection.toggle('roofIds', id),
    move: (s: Session, ids: Id[], vector: Vec2, preview: boolean) =>
      preview
        ? s.editor.preview('roof.move', { roofIds: ids, vector })
        : (s.run('roof.move', { roofIds: ids, vector }), null),
    vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) =>
      preview
        ? s.editor.preview('roof.moveVertex', { roofId: id, index, point })
        : (s.run('roof.moveVertex', { roofId: id, index, point }), null),
    outline: (m: Model, id: Id) => findRoof(m, id)?.outline ?? [],
  },
  // Schodiště (S2): klik vybere, tažení posune výběr; úchopy = body zadané čáry (stair.update) nebo hranice
  // zón (stair.setFootprint, K1b), sloupky pod podestou (stair.updateSupport, S5a).
  stair: {
    ids: (s: Session) => s.selection.stairs,
    select: (s: Session, id: Id) => s.selection.only('stairIds', [id]),
    toggle: (s: Session, id: Id) => s.selection.toggle('stairIds', id),
    move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
      const p = { stairIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
      return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
    },
    vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) => {
      const c = stairGripCommand(s.model, id, index, point);
      if (!c) return null;
      return preview ? s.editor.preview(c[0], c[1]) : (s.run(c[0], c[1]), null);
    },
    outline: stairGripPoints,
  },
  railing: RAILING_OPS,
  cabinet: CABINET_OPS,
  item: ITEM_OPS,
  symbol: SYMBOL_OPS,
  worktop: WORKTOP_OPS,
  electro: ELECTRO_OPS,
  drain: DRAIN_OPS,
  footing: FOOTING_OPS,
  ceiling: CEILING_OPS,
  beamBox: BEAM_BOX_OPS,
  ceilingLevel: LEVEL_OPS,
} as const;

import { roofUnder } from './outline-under.ts';
export { isOpenArea, outlineUnder, roofUnder } from './outline-under.ts';

/**
 * Hrana střechy (okap, hřeben, nároží…) má přednost před stěnou pod ní (střecha leží nad): vrátí režim
 * stisku (klik vybere, tažení posune), null po Shift (přidáno / ubráno), undefined = žádná hrana.
 */
export function pressRoofLine(s: Session, p: PointerInfo): Mode | null | undefined {
  // Shift přidává a ubírá celou střechu, hranu vybírá jen obyčejný klik.
  if (!p.shift && pickRoofEdge(s, p.screen)) return null;
  const id = roofUnder(s, p, true);
  if (!id) return undefined;
  pickOutline(s, 'roof', id, p.shift);
  return p.shift ? null : new PressOutlineMode(s, 'roof', id, p);
}

/** Shift = přidat / ubrat, jinak vybrat (když už vybraný není). */
export function pickOutline(s: Session, kind: OutlineKind, id: Id, shift: boolean) {
  if (shift) OPS[kind].toggle(s, id);
  else if (!OPS[kind].ids(s).includes(id)) OPS[kind].select(s, id);
}

const moveTracker = (v: Vec2): TrackerField[] => [
  { label: 'Posun', value: trackerMm(Math.hypot(v.x, v.y)), active: true },
  ...deltaFields({ x: 0, y: 0 }, v),
];

/** Stisk na desce / otvoru: klik vybere, tažení posune všechny vybrané stejného druhu. */
export class PressOutlineMode implements Mode {
  active = true;
  private dragging = false;
  private vector: Vec2 = { x: 0, y: 0 };

  constructor(
    private readonly s: Session,
    private readonly kind: OutlineKind,
    private readonly id: Id,
    private readonly start: PointerInfo,
  ) {}

  move(p: PointerInfo) {
    const far = Math.hypot(p.screen.x - this.start.screen.x, p.screen.y - this.start.screen.y) > DRAG_PX;
    if (!this.dragging && far) this.dragging = true;
    if (!this.dragging) return;
    const v = sub(p.world, this.start.world);
    const ops = OPS[this.kind];
    const r = { x: roundTo(v.x), y: roundTo(v.y) };
    this.vector = p.alt ? v : 'snap' in ops ? ops.snap(this.s, ops.ids(this.s), r) : r;
  }

  up(p: PointerInfo) {
    this.active = false;
    const ops = OPS[this.kind];
    if (!this.dragging) {
      if (!p.shift) ops.select(this.s, this.id);
      if (this.kind === 'slab') this.pickEdge(p);
      return;
    }
    if (Math.hypot(this.vector.x, this.vector.y) > 0.5) this.shift(false);
  }

  /** Klik těsně u hrany desky ji vybere do info boxu, klik do plochy výběr hrany zruší. */
  private pickEdge(p: PointerInfo) {
    const slab = findSlab(this.s.model, this.id);
    if (slab) setSlabEdge(this.s, slab.id, slabEdgeIndexAt(slab, p.world, this.s.viewport.px(7)));
  }

  /** Posun (nebo jeho náhled): jeden druh vlastním příkazem, smíšený výběr celý společnou službou. */
  private shift(preview: boolean): Model | null {
    const { s, vector } = this;
    if (isMixed(s.selection)) return dragSelection(s, vector, ['selection.move', {}], preview as true);
    const ops = OPS[this.kind];
    return ops.move(s, ops.ids(s), vector, preview);
  }

  down() {
    return false;
  }

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    if (!this.dragging) return {};
    return {
      previewModel: this.shift(true),
      lines: [[this.start.world, add(this.start.world, this.vector)]],
    };
  }

  tracker() {
    return this.dragging ? moveTracker(this.vector) : null;
  }
}

/** Posun bodu obrysu: přichytává se (Alt vypne), od sousedního bodu platí úhlové kroky. */
export class OutlineVertexMode extends ClickOrDrag {
  readonly hint = 'Klikni nebo pusť bod obrysu na nové místo (přichytává se; Alt vypne).';
  private point: Vec2;
  private readonly origin: Vec2;
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly kind: OutlineKind,
    private readonly id: Id,
    private readonly index: number,
    start: PointerInfo,
    drag: boolean,
  ) {
    super(s, start, drag);
    this.point = OPS[kind].outline(s.model, id)[index] ?? start.world;
    this.origin = this.point;
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const o = OPS[this.kind].outline(this.s.model, this.id);
    const from =
      this.kind === 'stair'
        ? stairGripFrom(this.s.model, this.id, this.index)
        : (o[(this.index - 1 + o.length) % o.length] ?? null);
    // K vlastnímu (původnímu) obrysu se nepřichytává; pomocné čáry vedou z jeho ostatních bodů.
    const exclude = new Set([this.id]);
    const guidePoints = o.filter((_, i) => i !== this.index);
    const next = o[(this.index + 1) % o.length];
    const ends = next && this.kind !== 'stair' ? [next] : [];
    const keys = { alt: p.alt, orthoOnly: p.shift, typedFromGrip: true };
    const r = this.s.snap(p.world, { ...keys, from, ends, exclude, guidePoints });
    this.point = this.byNumber(this.origin, r.point);
    this.preview =
      this.moved || !this.dragging
        ? OPS[this.kind].vertex(this.s, this.id, this.index, this.point, true)
        : null;
  }

  protected finish() {
    this.done();
    this.preview = null;
    OPS[this.kind].vertex(this.s, this.id, this.index, this.point, false);
  }

  tracker(): TrackerField[] {
    const d = Math.hypot(this.point.x - this.origin.x, this.point.y - this.origin.y);
    return [
      { label: 'Vzdálenost', value: typedText(this.s, trackerMm(d)), active: false },
      ...deltaFields(this.origin, this.point),
    ];
  }

  overlay(): Overlay {
    return { previewModel: this.preview, markers: [this.point] };
  }
}
