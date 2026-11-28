// Nástroj Popis skladby v okně řezu (česká výkresová praxe; Revit Multi-layer tag, Archicad Composite label):
// první klik na řezanou stěnu, desku nebo střechu = bod uchycení, další kliky = body odkazové čáry – první vždy kolmo
// ke konstrukci, další se srovnají vodorovně / svisle (Shift = volně). Dvojklik, Enter nebo pravé tlačítko
// popis vloží (poslední bod = spodek popisky, nad ním řádky a kolečko), Esc vrátí bod; celá popiska je
// během kreslení vidět jako náhled. Popis pod kurzorem jde vybrat (Shift přidá) a táhnout (čára zůstane
// v pravých úhlech). Model se mění jen příkazy compositionTag.* (jako AI).
import {
  cutRowOf,
  drawCompositionTag,
  moveLeaderEnd,
  nextLeaderPoint,
  normalizeLeader,
  roofCutAt,
  sectionPickAt,
  tagAnchorOf,
  tagCross,
  tagLayout,
  tagTextBox,
  type CompositionTag,
  type Id,
  type TagAnchor,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import { tagDefaults } from '../../session/tag-defaults.ts';
import type { Session } from '../../session/session.ts';

const PICK_PX = 3;
const DOUBLE_MS = 400;

const segDist = (p: Vec2, a: Vec2, b: Vec2) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

interface Drawing {
  readonly elementId: Id;
  /** Bod uchycení na konstrukci a kolmice k ní (z jádra, stejně jako příkaz). */
  readonly at: Vec2;
  readonly anchor: TagAnchor;
  readonly axis: Vec2;
  /** Body čáry vůči bodu uchycení. */
  readonly pts: Vec2[];
  last: { time: number; screen: Vec2 } | null;
}

interface Drag {
  readonly id: Id;
  readonly start: Vec2;
  moved: boolean;
}

export class SectionTagInput {
  private draw: Drawing | null = null;
  private mouse: Vec2 | null = null;
  private shift = false;
  private drag: Drag | null = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  get active(): boolean {
    return this.s.tool.id === 'compositionTag';
  }

  get dragging(): boolean {
    return !!this.drag;
  }

  /** Řezaná stěna, deska nebo střecha pod kurzorem (nejbližší). */
  private elementAt(p: Vec2): Id | null {
    const sec = this.s.model.sections[this.sectionId];
    if (!sec) return null;
    const ids = sectionPickAt(this.s.model, sec, p, this.v.px(PICK_PX));
    // Trám krovu skladbu nemá – krokev ležící ve vrstvě střechy popis nepřebere (S4a).
    const layered = ids.filter((id) => this.s.model.elements[id]?.category !== 'beam');
    return layered.find((id) => cutRowOf(this.s.model, sec, id)) ?? roofCutAt(this.s.model, sec, p);
  }

  /** Začátek kreslení: bod uchycení a kolmice v místě kliku. */
  private start(id: Id, p: Vec2): Drawing | null {
    const sec = this.s.model.sections[this.sectionId];
    const anchor = sec ? tagAnchorOf(this.s.model, sec, id, p) : null;
    const c = sec && anchor ? tagCross(this.s.model, sec, id, anchor) : null;
    return c && anchor ? { elementId: id, at: c.anchor, anchor, axis: c.axis, pts: [], last: null } : null;
  }

  /** Další bod čáry pod kurzorem (vůči bodu uchycení, srovnaný podle pravidla jádra). */
  private next(d: Drawing, p: Vec2, free: boolean): Vec2 {
    const rel = { x: p.x - d.at.x, y: p.y - d.at.y };
    return nextLeaderPoint(d.axis, d.pts, rel, free);
  }

  click(p: Vec2, shift = false) {
    const d = this.draw;
    if (!d) {
      const id = this.elementAt(p);
      if (!id)
        return this.s.toast('Klikni na řezanou stěnu, desku nebo střechu (ne na prvek v pohledu).', 'bad');
      this.draw = this.start(id, p);
      return;
    }
    const screen = this.v.toScreen(p);
    const now = performance.now();
    const twice =
      d.last &&
      now - d.last.time < DOUBLE_MS &&
      Math.hypot(screen.x - d.last.screen.x, screen.y - d.last.screen.y) < 6;
    if (twice && d.pts.length) return void this.finish();
    d.pts.push(this.next(d, p, shift));
    d.last = { time: now, screen };
  }

  /** Dvojklik / Enter / pravé tlačítko: vloží popis; true = bylo co vložit. */
  finish(): boolean {
    const d = this.draw;
    if (!d) return false;
    if (!d.pts.length) return true;
    const r = this.s.run('compositionTag.create', {
      sectionId: this.sectionId,
      elementId: d.elementId,
      at: d.at,
      points: d.pts.map((q) => ({ x: d.at.x + q.x, y: d.at.y + q.y })),
      ...tagDefaults(this.s),
    });
    if (r.ok) this.draw = null;
    return true;
  }

  /** Esc: ubere poslední bod, pak zruší rozkreslený popis. */
  escape(): boolean {
    const d = this.draw;
    if (!d) return false;
    if (d.pts.length) d.pts.pop();
    else this.draw = null;
    return true;
  }

  /** Popis pod kurzorem: kolečko s řádky (obdélník) nebo odkazová čára. */
  hit(p: Vec2): { id: Id } | null {
    const m = this.s.model;
    const sec = m.sections[this.sectionId];
    if (!sec) return null;
    const tol = this.v.px(4);
    for (const t of Object.values(m.compositionTags)) {
      if (t.sectionId !== sec.id) continue;
      const l = tagLayout(m, sec, t);
      if (!l) continue;
      const b = tagTextBox(l, t.side, m.display.paperSizes, sec.scale);
      const inBox = p.x >= b.x0 - tol && p.x <= b.x1 + tol && p.y >= b.y0 - tol && p.y <= b.y1 + tol;
      const onLine = l.path.some((a, i) => i > 0 && segDist(p, l.path[i - 1] as Vec2, a) <= tol);
      if (inBox || onLine) return { id: t.id };
    }
    return null;
  }

  /** Stisk mimo nástroj: na popisu ho vybere a začne tažení kolečka; false = popis tu není. */
  press(p: Vec2, shift: boolean): boolean {
    const h = this.hit(p);
    if (!h) return false;
    if (shift) this.s.selection.toggleLevelDim(h.id);
    else if (!this.s.selection.levelDims.includes(h.id))
      this.s.selection.set([], [], [], [], [], [], [], [h.id]);
    this.drag = { id: h.id, start: p, moved: false };
    this.s.changed();
    return true;
  }

  move(p: Vec2, shift = false) {
    this.mouse = p;
    this.shift = shift;
    if (this.drag)
      this.drag.moved ||= Math.hypot(p.x - this.drag.start.x, p.y - this.drag.start.y) > this.v.px(3);
  }

  release() {
    const d = this.drag;
    this.drag = null;
    const m = this.mouse;
    if (!d?.moved || !m) return;
    this.s.run('compositionTag.move', { tagId: d.id, delta: { x: m.x - d.start.x, y: m.y - d.start.y } });
  }

  /** Popis tak, jak by vznikl: rozkreslený (body + bod pod myší) nebo tažený (stejné pravidlo jako příkaz). */
  private ghost(m: Vec2): CompositionTag | null {
    const model = this.s.model;
    const sec = model.sections[this.sectionId];
    if (!sec) return null;
    const d = this.draw;
    if (d) {
      const leader = normalizeLeader(d.axis, [...d.pts, this.next(d, m, this.shift)]);
      if (!leader) return null;
      const base = { id: 'náhled', sectionId: sec.id, elementId: d.elementId, annotationLayerId: '' };
      return { ...tagDefaults(this.s), ...base, anchor: d.anchor, leader, locked: false };
    }
    const g = this.drag;
    const t = g?.moved ? model.compositionTags[g.id] : undefined;
    if (!g || !t) return null;
    const delta = { x: m.x - g.start.x, y: m.y - g.start.y };
    const axis = tagCross(model, sec, t.elementId, t.anchor)?.axis;
    return { ...t, leader: (axis && moveLeaderEnd(axis, t.leader, delta)) || t.leader };
  }

  /** Náhled celé popisky (čára, kolečko, řádky) při kreslení a tažení. */
  overlay(r: RenderContext) {
    const m = this.mouse;
    const sec = this.s.model.sections[this.sectionId];
    const t = m ? this.ghost(m) : null;
    const l = t && sec ? tagLayout(this.s.model, sec, t) : null;
    if (!t || !l || !sec) return;
    const g = { ...this.s.model.display.baseGraphics, projectionPen: 1 };
    for (const p of drawCompositionTag(t, l, this.s.model.display.paperSizes, sec.scale, g))
      drawPrimitive(r, p, AUX);
  }
}
