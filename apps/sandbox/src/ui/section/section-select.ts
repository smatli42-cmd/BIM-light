// Výběr prvků v okně řezu (pokyn uživatele 2026-11-27; pravidla-interakce → Výběr, Revit / Archicad): klik
// vybere prvek pod kurzorem (stěna, deska, otvor, trám, střecha – řezané i za rovinou), Shift přidá / ubere, klik do prázdna
// výběr zruší, tažení zleva doprava = rámeček jen celých prvků, zprava doleva i protnutých, Tab jako v Revitu
// posouvá předvýběr po kandidátech pod kurzorem (skupina → jednotlivé prvky, klik vybere zvýrazněného), klik
// na prvek skupiny vybere celou skupinu (Skupiny prvků 1), Ctrl+A vybere vše v řezu, pravé tlačítko nabídku. Výběr je společný se všemi okny
// (s.selection) – vybraná stěna je vybraná i v půdorysu a ve 3D. Jádro: section.pick / section.pickBox.
import {
  sectionPickAt,
  sectionPickBox,
  sectionShapes,
  type Id,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { openingMenu, wallMenu } from '../../interaction/tools/select/menus.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import { afterPick, selectedIds } from '../../session/groups.ts';
import { PickCycle } from '../../session/pick-cycle.ts';
import type { Session } from '../../session/session.ts';

const PICK_PX = 4;
const DRAG_PX = 4;

export class SectionSelect {
  private start: { screen: Vec2; shift: boolean } | null = null;
  private end: Vec2 | null = null;
  /** Kandidáti pod kurzorem a Tab (pravidla-interakce: Výběr – Tab). */
  private readonly cycle: PickCycle;
  /** Prvek pod kurzorem (karta prvku). */
  hover: Id | null = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {
    this.cycle = new PickCycle(s);
  }

  /** Předvýběr: kandidát pod kurzorem (prvek ve skupině = celá skupina), po Tabu zvýrazněný kandidát. */
  get highlighted(): ReadonlySet<Id> {
    const lit = this.cycle.highlighted;
    return new Set(lit.length ? lit : this.hover ? [this.hover] : []);
  }

  private get section() {
    return this.s.model.sections[this.sectionId];
  }

  /** Prvky pod bodem podle filtru výběru (stěny a jejich otvory, desky). */
  pickAt(p: Vec2): Id[] {
    const sec = this.section;
    if (!sec) return [];
    return sectionPickAt(this.s.model, sec, p, this.v.px(PICK_PX)).filter((id) => this.allowed(id));
  }

  private allowed(id: Id): boolean {
    const el = this.s.model.elements[id];
    if (el?.category === 'slab') return this.s.filter.slabs;
    if (el?.category === 'beam') return this.s.filter.beams !== false;
    if (el?.category === 'roof' || this.s.model.stairs[id] || this.s.model.railings[id]) return true;
    return this.s.filter.walls;
  }

  /** Nastaví (nebo přidá) prvky do společného výběru podle druhu. */
  private apply(ids: readonly Id[], add: boolean) {
    const sel = this.s.selection;
    const of = (cat: string) => ids.filter((id) => this.s.model.elements[id]?.category === cat);
    const openings = ids.filter((id) => this.s.model.openings[id]);
    const stairs = ids.filter((id) => this.s.model.stairs[id]);
    const rails = ids.filter((id) => this.s.model.railings[id]);
    if (!add)
      return sel.set(
        of('wall'),
        [],
        openings,
        of('slab'),
        [],
        [],
        [],
        [],
        of('roof'),
        of('beam'),
        [],
        stairs,
        rails,
      );
    sel.set(
      [...new Set([...sel.walls, ...of('wall')])],
      sel.dims,
      [...new Set([...sel.openings, ...openings])],
      [...new Set([...sel.slabs, ...of('slab')])],
      sel.slabOpenings,
      sel.rooms,
      sel.sections,
      sel.levelDims,
      [...new Set([...sel.roofs, ...of('roof')])],
      [...new Set([...sel.beams, ...of('beam')])],
      sel.drafts,
      [...new Set([...sel.stairs, ...stairs])],
      [...new Set([...sel.railings, ...rails])],
    );
  }

  private toggle(id: Id) {
    const sel = this.s.selection;
    if (this.s.model.openings[id]) sel.toggleOpening(id);
    else if (this.s.model.stairs[id]) sel.toggleStair(id);
    else if (this.s.model.railings[id]) sel.toggleRailing(id);
    else if (this.s.model.elements[id]?.category === 'slab') sel.toggleSlab(id);
    else if (this.s.model.elements[id]?.category === 'beam') sel.toggleBeam(id);
    else if (this.s.model.elements[id]?.category === 'roof') sel.toggleRoof(id);
    else sel.toggleWall(id);
  }

  /** Klik po Tabu vybere zvýrazněného kandidáta (má přednost před úchopy a tažením); true = vybráno. */
  clickTabbed(shift: boolean): boolean {
    if (!this.cycle.click(shift)) return false;
    this.s.changed();
    return true;
  }

  /** Stisk levého tlačítka (nic jiného – kóty – pod kurzorem nebylo); shift = Shift nebo Ctrl. */
  press(screen: Vec2, p: Vec2, shift: boolean) {
    const id = this.pickAt(p)[0];
    if (id) {
      const before = selectedIds(this.s);
      if (shift) this.toggle(id);
      else if (!this.s.selection.has(id)) this.apply([id], false);
      afterPick(this.s, before, shift);
      this.s.changed();
      return;
    }
    this.start = { screen, shift };
    this.end = screen;
  }

  /** true = je potřeba překreslit. */
  move(screen: Vec2, p: Vec2): boolean {
    if (this.start) {
      this.end = screen;
      return true;
    }
    const ids = this.pickAt(p);
    const lit = this.cycle.highlighted;
    this.cycle.update(ids);
    const h = ids[0] ?? null;
    const changed = h !== this.hover || lit !== this.cycle.highlighted;
    this.hover = h;
    return changed;
  }

  get dragging(): boolean {
    return !!this.start;
  }

  release() {
    const st = this.start;
    const end = this.end;
    this.start = this.end = null;
    if (!st || !end) return;
    const sec = this.section;
    const before = selectedIds(this.s);
    if (Math.hypot(end.x - st.screen.x, end.y - st.screen.y) < DRAG_PX) {
      if (!st.shift) this.s.selection.set([]);
    } else if (sec) {
      const crossing = end.x < st.screen.x;
      const ids = sectionPickBox(this.s.model, sec, this.v.toWorld(st.screen), this.v.toWorld(end), crossing);
      this.apply(
        ids.filter((id) => this.allowed(id)),
        st.shift,
      );
    }
    afterPick(this.s, before, false);
    this.s.changed();
  }

  /** Tab: předvýběr dalšího kandidáta pod kurzorem (vybere se až klikem); `back` = Shift+Tab. */
  tab(back = false): boolean {
    if (!this.cycle.next(back)) return false;
    this.s.changed();
    return true;
  }

  /** Karta prvku po Tabu (kandidát a pořadí). */
  get card() {
    return this.cycle.card;
  }

  escape() {
    this.cycle.reset();
  }

  /** Ctrl+A: všechny prvky řezu (podle filtru). */
  selectAll() {
    const sec = this.section;
    if (!sec) return;
    const ids = [...new Set(sectionShapes(this.s.model, sec).map((x) => x.id))].filter((id) =>
      this.allowed(id),
    );
    this.apply(ids, false);
    this.s.changed();
  }

  /** Pravé tlačítko: nabídka stěny / otvoru jako v půdorysu (vybere prvek, když vybraný není). */
  context(screen: Vec2, p: Vec2) {
    const id = this.pickAt(p)[0];
    if (!id) return;
    if (!this.s.selection.has(id)) this.apply([id], false);
    if (this.s.model.openings[id]) openingMenu(this.s, id, screen);
    else if (this.s.model.elements[id]?.category === 'wall') wallMenu(this.s, id, screen);
    this.s.changed();
  }

  /** Rámeček výběru (plný zleva, čárkovaný zprava jako v půdorysu). */
  overlay(r: RenderContext) {
    const st = this.start;
    const end = this.end;
    if (!st || !end || Math.hypot(end.x - st.screen.x, end.y - st.screen.y) < DRAG_PX) return;
    const a = this.v.toWorld(st.screen);
    const b = this.v.toWorld(end);
    const box: Primitive = {
      kind: 'line',
      points: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }],
      closed: true,
      stroke: { pen: 1, color: AUX, lineType: end.x < st.screen.x ? 'dashed' : 'solid' },
      source: { role: 'rámeček' },
    };
    drawPrimitive(r, box, AUX);
  }
}
