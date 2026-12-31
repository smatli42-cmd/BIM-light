// Nástroj Popis skladby v okně řezu (česká výkresová praxe; Revit Multi-layer tag, Archicad Composite label):
// první klik na řezanou stěnu, desku nebo střechu = bod uchycení, další kliky = body odkazové čáry – první vždy
// kolmo ke konstrukci, další se srovnají vodorovně / svisle (Shift = volně). Dvojklik, Enter nebo pravé tlačítko
// popis vloží (poslední bod = spodek popisky, nad ním řádky a kolečko), Esc vrátí bod; celá popiska je během
// kreslení vidět jako náhled. Jen příkaz compositionTag.create (jako AI).
import {
  cutRowOf,
  nextLeaderPoint,
  normalizeLeader,
  roofCutAt,
  sectionPickAt,
  tagAnchorOf,
  tagCross,
  type CompositionTag,
  type Id,
  type TagAnchor,
  type Vec2,
} from '@bim-light/core';
import { tagDefaults } from '../../session/tag-defaults.ts';
import type { KeyInfo, PointerInfo } from '../types.ts';
import type { SectionOverlay, SectionTool } from './prims.ts';
import type { SectionSpace } from './space.ts';
import { tagPrims } from './tags.ts';

const PICK_PX = 3;

interface Drawing {
  readonly elementId: Id;
  /** Bod uchycení na konstrukci a kolmice k ní (z jádra, stejně jako příkaz). */
  readonly at: Vec2;
  readonly anchor: TagAnchor;
  readonly axis: Vec2;
  /** Body čáry vůči bodu uchycení. */
  readonly pts: Vec2[];
}

export class SectionTagTool implements SectionTool {
  readonly id = 'compositionTag';
  private draw: Drawing | null = null;
  private mouse: PointerInfo | null = null;

  constructor(private readonly sp: SectionSpace) {}

  hint(): string {
    if (!this.draw) return 'Klikni na řezanou stěnu, desku nebo střechu – bod uchycení popisu.';
    return 'Klikni na lom čáry; dvojklik nebo Enter = místo popisky. Shift volně, Esc vrátí bod.';
  }

  /** Řezaná stěna, deska nebo střecha pod kurzorem (nejbližší). */
  private elementAt(p: Vec2): Id | null {
    const { s, sec } = this.sp;
    if (!sec) return null;
    const ids = sectionPickAt(s.model, sec, p, this.sp.px(PICK_PX));
    // Trám krovu skladbu nemá – krokev ležící ve vrstvě střechy popis nepřebere (S4a).
    const layered = ids.filter((id) => s.model.elements[id]?.category !== 'beam');
    return layered.find((id) => cutRowOf(s.model, sec, id)) ?? roofCutAt(s.model, sec, p);
  }

  /** Začátek kreslení: bod uchycení a kolmice v místě kliku. */
  private begin(id: Id, p: Vec2): Drawing | null {
    const { s, sec } = this.sp;
    const anchor = sec ? tagAnchorOf(s.model, sec, id, p) : null;
    const c = sec && anchor ? tagCross(s.model, sec, id, anchor) : null;
    return c && anchor ? { elementId: id, at: c.anchor, anchor, axis: c.axis, pts: [] } : null;
  }

  /** Další bod čáry pod kurzorem (vůči bodu uchycení, srovnaný podle pravidla jádra). */
  private next(d: Drawing, p: PointerInfo): Vec2 {
    const rel = { x: p.world.x - d.at.x, y: p.world.y - d.at.y };
    return nextLeaderPoint(d.axis, d.pts, rel, p.shift);
  }

  move(p: PointerInfo) {
    this.mouse = p;
  }

  down(p: PointerInfo) {
    if (p.button === 2) return void this.finish();
    if (p.button !== 0) return;
    if (this.draw) return void this.draw.pts.push(this.next(this.draw, p));
    const id = this.elementAt(p.world);
    if (!id) this.sp.s.toast('Klikni na řezanou stěnu, desku nebo střechu (ne na prvek v pohledu).', 'bad');
    else this.draw = this.begin(id, p.world);
  }

  up() {}

  /** Druhý stisk dvojkliku přidal bod navíc ve stejném místě – popis končí tím předchozím. */
  dblclick() {
    if (!this.draw || this.draw.pts.length < 2) return;
    this.draw.pts.pop();
    this.finish();
  }

  /** Dvojklik / Enter / pravé tlačítko: vloží popis; true = kreslí se. */
  private finish(): boolean {
    const d = this.draw;
    if (!d) return false;
    if (!d.pts.length) return true;
    const r = this.sp.s.run('compositionTag.create', {
      sectionId: this.sp.sectionId,
      elementId: d.elementId,
      at: d.at,
      points: d.pts.map((q) => ({ x: d.at.x + q.x, y: d.at.y + q.y })),
      ...tagDefaults(this.sp.s),
    });
    if (r.ok) this.draw = null;
    return true;
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Backspace') return this.escape(); // poslední bod (standard ručního kreslení 2.12)
    return k.key === 'Enter' && this.finish();
  }

  /** Esc: ubere poslední bod, pak zruší rozkreslený popis. */
  drawing = () => !!this.draw;

  escape(): boolean {
    if (!this.draw) return false;
    if (!this.draw.pts.pop()) this.draw = null;
    return true;
  }

  tracker = () => null;

  /** Popis tak, jak by vznikl: zadané body a bod pod myší. */
  private ghost(): CompositionTag | null {
    const [d, m] = [this.draw, this.mouse];
    const leader = d && m ? normalizeLeader(d.axis, [...d.pts, this.next(d, m)]) : null;
    if (!d || !leader) return null;
    const { sectionId } = this.sp;
    const base = { id: 'náhled', sectionId, elementId: d.elementId, annotationLayerId: '' };
    return { ...tagDefaults(this.sp.s), ...base, anchor: d.anchor, leader, locked: false };
  }

  overlay(): SectionOverlay {
    return { prims: tagPrims(this.sp, this.ghost()) };
  }
}
