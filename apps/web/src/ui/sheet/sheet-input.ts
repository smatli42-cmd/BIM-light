// Ovládání okna výkresu (návrh výkresových listů 3.5): klik vybere kresbu, tah ji posune s přichycením
// (okraje rámečku, okraje a osy kreseb, projekční vazba; Shift = jen svisle / vodorovně, Alt = bez přichycení),
// tah titulku ho přesune vůči kresbě (sheet-title.ts), dvojklik na titulek otevře přepis celého řádku,
// kolečko a prostřední tlačítko posouvají a zoomují papír, dvojklik otevře pohled kresby, šipky posunou
// o 1 mm (Shift 10 mm), R kresbu otočí, Delete ji odebere, Ctrl+Z / Ctrl+Y Zpět a Znovu (jako okno výkresu obkladu). Logika přichycení je v jádře (snapDrawing).
import { composeSheet, snapDrawing, type ComposedSheet, type SnapGuide, type Vec2 } from '@bim-light/core';
import { open3DView } from '../../view3d/state.ts';
import type { Session } from '../../session/session.ts';
import { openRoomElevation, openSection } from '../../session/section-windows.ts';
import { showPlanTab } from '../../session/tabs.ts';
import type { Viewport } from '../../canvas/viewport.ts';
import {
  cropCursor,
  cropParams,
  edgesAt,
  moveCrop,
  startCrop,
  type CropDrag,
  type PaperRect,
} from './sheet-crop.ts';
import { turnDrawing } from './turn-drawing.ts';
import { moveTitle, startTitle, titleAt, withTitlePreview, type TitleDrag } from './sheet-title.ts';

/** Tolerance přichycení na obrazovce (px). */
const SNAP_PX = 8;

interface Drag {
  readonly id: string;
  readonly from: Vec2;
  readonly at: Vec2;
  delta: Vec2;
  moved: boolean;
}

export class SheetInput {
  selected: string | null = null;
  drag: Drag | null = null;
  guides: readonly SnapGuide[] = [];
  /** Tah úchopu rámečku vybrané kresby (ořez). */
  crop: CropDrag | null = null;
  private cropFrom: PaperRect | null = null;
  /** Tah titulku kresby. */
  title: TitleDrag | null = null;
  private pan: Vec2 | null = null;

  constructor(
    private readonly s: Session,
    private readonly sheetId: string,
    private readonly v: Viewport,
    private readonly onSelect: (id: string | null) => void,
    private readonly onEditTitle: (id: string) => void,
  ) {}

  composed(): ComposedSheet | null {
    return withTitlePreview(this.s.model, composeSheet(this.s.model, this.sheetId), this.title);
  }

  /** Leží bod papíru na kresbě pohledu nebo jejím titulku (tah ji posune, rámeček výběru tam nezačíná)? */
  onDrawing(p: Vec2): boolean {
    const id = this.selected;
    const crop = !!id && !!edgesAt(this.s.model, this.sheetId, id, p, this.v);
    return crop || this.hit(p) !== null || titleAt(this.composed(), p) !== null;
  }

  /** Kresba pod bodem papíru (poslední nahoře). */
  hit(p: Vec2): string | null {
    const c = this.composed();
    const inside = (r: { x: number; y: number; w: number; h: number }) =>
      p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const d = [...(c?.drawings ?? [])].reverse().find((x) => inside(x.rect));
    return d?.drawing.id ?? null;
  }

  /** Vybere kresbu (klik na papír, nebo řádek „Kresby na výkrese“ v info boxu). */
  select(id: string | null) {
    this.selected = id;
    this.onSelect(id);
  }

  down(screen: Vec2, button: number) {
    if (button === 1) {
      this.pan = screen;
      return;
    }
    if (button !== 0) return;
    const p = this.v.toWorld(screen);
    if (this.startCropAt(p)) return;
    const titleOf = titleAt(this.composed(), p);
    if (titleOf) {
      this.select(titleOf);
      this.title = startTitle(this.composed(), titleOf, p);
      return;
    }
    const id = this.hit(p);
    this.select(id);
    const d = id && this.s.model.sheets[this.sheetId]?.drawings.find((x) => x.id === id);
    this.drag = d ? { id: d.id, from: p, at: d.at, delta: { x: 0, y: 0 }, moved: false } : null;
  }

  /** Úchop rámečku vybrané kresby pod bodem papíru → začátek ořezu. */
  private startCropAt(p: Vec2): boolean {
    const id = this.selected;
    const edges = id && edgesAt(this.s.model, this.sheetId, id, p, this.v);
    const c = id && edges ? startCrop(this.s.model, this.sheetId, id, edges) : null;
    this.crop = c;
    this.cropFrom = c ? { ...c.rect } : null;
    return !!c;
  }

  /** Kurzor nad úchopem rámečku vybrané kresby. */
  cursor(screen: Vec2): string {
    const id = this.selected;
    if (this.crop) return cropCursor(this.crop.edges);
    if (this.title || titleAt(this.composed(), this.v.toWorld(screen))) return 'move';
    return id ? cropCursor(edgesAt(this.s.model, this.sheetId, id, this.v.toWorld(screen), this.v)) : '';
  }

  move(screen: Vec2, alt: boolean, shift: boolean) {
    if (this.crop && this.cropFrom) {
      moveCrop(this.crop, this.cropFrom, this.v.toWorld(screen));
      return;
    }
    const t = this.title;
    if (t) {
      const p = this.v.toWorld(screen);
      // Klik bez tahu (do 2 px) titulek nepřesune.
      if (t.pos || Math.hypot(p.x - t.from.x, p.y - t.from.y) * this.v.s > 2)
        moveTitle(this.s.model, t, p, SNAP_PX / this.v.s, alt);
      return;
    }
    if (this.pan) {
      this.v.pan(screen.x - this.pan.x, screen.y - this.pan.y);
      this.pan = screen;
      return;
    }
    const g = this.drag;
    const sheet = this.s.model.sheets[this.sheetId];
    if (!g || !sheet) return;
    const p = this.v.toWorld(screen);
    let dx = p.x - g.from.x;
    let dy = p.y - g.from.y;
    if (shift) [dx, dy] = Math.abs(dx) > Math.abs(dy) ? [dx, 0] : [0, dy];
    const want = { x: g.at.x + dx, y: g.at.y + dy };
    const r = snapDrawing(this.s.model, sheet, g.id, want, SNAP_PX / this.v.s, alt);
    const at = shift ? { x: dx ? r.at.x : g.at.x, y: dy ? r.at.y : g.at.y } : r.at;
    g.delta = { x: at.x - g.at.x, y: at.y - g.at.y };
    g.moved ||= Math.hypot(dx, dy) * this.v.s > 2;
    this.guides = r.guides;
  }

  up() {
    this.pan = null;
    const t = this.title;
    this.title = null;
    if (t?.pos) {
      this.s.run('sheet.setTitlePos', { sheetId: this.sheetId, drawingId: t.id, pos: t.pos });
      return;
    }
    const c = this.crop;
    const from = this.cropFrom;
    this.crop = null;
    this.cropFrom = null;
    if (c && from) {
      const changed = Math.abs(c.rect.w - from.w) + Math.abs(c.rect.h - from.h) > 0.01;
      const params = changed && cropParams(this.s.model, this.sheetId, c);
      if (params) this.s.run('sheet.cropDrawing', params);
      return;
    }
    const g = this.drag;
    this.drag = null;
    this.guides = [];
    if (!g?.moved) return;
    const at = { x: g.at.x + g.delta.x, y: g.at.y + g.delta.y };
    this.s.run('sheet.moveDrawing', { sheetId: this.sheetId, drawingId: g.id, at });
  }

  /** Dvojklik na titulek = přepis celého řádku; jinde otevře pohled kresby (3.5). */
  open(screen: Vec2) {
    const titleOf = titleAt(this.composed(), this.v.toWorld(screen));
    if (titleOf) return this.onEditTitle(titleOf);
    const id = this.hit(this.v.toWorld(screen));
    const d = id && this.s.model.sheets[this.sheetId]?.drawings.find((x) => x.id === id);
    if (!d) return;
    const { kind, id: sourceId } = d.source;
    if (kind === 'section') openSection(this.s, sourceId);
    else if (kind === 'roomElevation') openRoomElevation(this.s, sourceId);
    else if (kind === 'view3d') open3DView(this.s, sourceId);
    else if (this.s.model.views[sourceId]) showPlanTab(this.s, this.s.active, { kind: 'plan', id: sourceId });
  }

  /** Esc: rozběhnutý tah se zruší bez zápisu, jinak se odznačí vybraná kresba (standard 2.15). */
  private escape(): boolean {
    const dragging = this.drag?.moved || this.crop || this.title;
    this.drag = this.crop = this.title = this.cropFrom = null;
    this.guides = [];
    if (dragging) return true;
    if (!this.selected) return false;
    this.select(null);
    return true;
  }

  /** R = vybraná kresba o 90° proti směru hodin (Shift+R patří Zábradlí); během kreslení nic. */
  private turnKey(e: KeyboardEvent): boolean {
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
    if (!plain || e.key.toLowerCase() !== 'r' || this.s.tool.id !== 'select') return false;
    turnDrawing(this.s, this.sheetId, this.selected, 90);
    return true;
  }

  /** Klávesy okna výkresu; vrátí true, když je zpracovalo. */
  key(e: KeyboardEvent): boolean {
    if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) {
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) this.s.undo();
      else this.s.redo();
      this.s.changed();
      return true;
    }
    if (e.key === 'Escape') return this.escape();
    if (this.turnKey(e)) return true;
    const id = this.selected;
    const d = id && this.s.model.sheets[this.sheetId]?.drawings.find((x) => x.id === id);
    if (!d) return false;
    if (e.key === 'Delete') {
      this.s.run('sheet.removeDrawing', { sheetId: this.sheetId, drawingId: d.id });
      this.select(null);
      return true;
    }
    const step = e.shiftKey ? 10 : 1;
    const dir: Record<string, Vec2> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    const m = dir[e.key];
    if (!m) return false;
    const at = { x: d.at.x + m.x, y: d.at.y + m.y };
    this.s.run('sheet.moveDrawing', { sheetId: this.sheetId, drawingId: d.id, at });
    return true;
  }
}
