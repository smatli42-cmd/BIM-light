// Výřez velké kresby editoru skříně podle schválené makety okna (R7 A): obrazovka ukazuje skříň v její vlastní
// soustavě – čelo zepředu, řez podle směru pohledu, půdorys s čelem dole, i když skříň v domě stojí natočená.
// Nástroje editoru dál pracují v souřadnicích kresby pohledu (jádro), převod mezi nimi dává picMap.
import { type Cabinet, type Model, type Vec2, type ViewMap } from '@bim-light/core';
import { Viewport } from '../../canvas/viewport.ts';
import { uiK } from '../../session/ui-scale.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { Rect } from '../cabinet-panel/elevation.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { picMap } from './pic-map.ts';

/** Kolik px má bod obrázku (12 bodů = 1 rem). */
export const ptPx = () => uiK() / 1.2;

/** Okraje kresby v bodech: nahoře, vpravo, dole, vlevo (místo na kóty a značku řezu). */
const PAD = [30, 56, 70, 84] as const;

/** Šířka kresby v bodech, pod kterou se boční okraje zmenšují. */
const NARROW = 320;

const SAME: ViewMap = { to: (p) => p, from: (p) => p };

export class LocalViewport extends Viewport {
  private map: ViewMap = SAME;
  private last = '';
  private readonly state = () => `${this.s}|${this.ox}|${this.oy}`;

  override toScreen(p: Vec2): Vec2 {
    return super.toScreen(this.map.from(p));
  }

  override toWorld(p: Vec2): Vec2 {
    return this.map.to(super.toWorld(p));
  }

  /** Převod se mění s modelem (posun a natočení skříně, jiný řez). */
  follow(m: Model, c: Cabinet, kind: EditorViewKind) {
    this.map = picMap(m, c, kind);
  }

  override resize(width: number, height: number) {
    const keep = this.map;
    this.map = SAME;
    super.resize(width, height);
    this.map = keep;
  }

  override zoomAt(screen: Vec2, k: number) {
    const keep = this.map;
    this.map = SAME;
    super.zoomAt(screen, k);
    this.map = keep;
  }

  /** Uživatel s výřezem nehýbal – kresba se smí znovu přizpůsobit změněné skříni. */
  untouched(): boolean {
    return this.last === this.state();
  }

  /** Celá skříň i s kótami do okna, okraje podle makety. */
  fitBox(b: Rect) {
    const u = ptPx();
    // V úzkém okně (dvě vedle sebe) se boční okraje zmenší, ať kresba nezmizí.
    const side = u * Math.min(1, Math.max(0.5, this.width / u / NARROW));
    const [top, right, bottom, left] = [PAD[0] * u, PAD[1] * side, PAD[2] * u, PAD[3] * side] as const;
    const [w, h] = [Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0)];
    const [aw, ah] = [Math.max(1, this.width - left - right), Math.max(1, this.height - top - bottom)];
    this.s = Math.max(0.005, Math.min(aw / w, ah / h));
    this.ox = left + (aw - w * this.s) / 2 - b.x0 * this.s;
    this.oy = this.height - bottom - (ah - h * this.s) / 2 + b.z0 * this.s;
    this.last = this.state();
  }

  /** Umístění obrázku v bodech. */
  place(): Place {
    const u = ptPx();
    return { x: this.ox / u, y: this.oy / u, k: this.s / u };
  }
}
