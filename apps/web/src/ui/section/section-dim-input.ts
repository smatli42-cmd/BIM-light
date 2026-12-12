// Nástroj Kóta v okně řezu (hlášení uživatele 2026-11-27; Revit / Archicad kóta v řezu): klik na úroveň
// (podlaží, horní / spodní hrana či osa prvku nebo dílce) nebo bok, další kliky na cíle stejného směru tvoří
// řetěz (pokyn uživatele 2026-12-12, jako v půdorysu); klik do volna řetěz usadí, Esc vrátí poslední cíl. Úroveň = svislá kóta výšek, bok = vodorovná kóta po výkrese. Přichytí se
// do 8 px. Kóta pod kurzorem jde vybrat a táhnout (posun kótovací čáry). Klik na číslo kóty otevře pole
// hodnoty – nové číslo posune trám (sectionDim.setValue, připomínka uživatele 2026-11-29; vybraný trám se
// hýbe, jinak druhý odkaz). Jen příkazy sectionDim.*.
import {
  formatLength,
  parseNumber,
  sectionDimValue,
  levelTargetAt,
  levelTargets,
  sectionDimPoints,
  sideTargets,
  snapSectionDimLine,
  type SectionLineSnap,
  type Id,
  type Model,
  type Primitive,
  type SectionDimRef,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';

const SNAP_PX = 8;
const HIT_PX = 6;

/** Cíl kóty: odkaz, směr kóty a souřadnice (z u úrovně, u u boku). */
interface Pick {
  readonly ref: SectionDimRef;
  /** Klíč odkazu (porovnání v řetězu bez převodu při každém pohybu myši). */
  readonly key: string;
  readonly vertical: boolean;
  readonly at: number;
  /** Rozsah, kde cíl leží (u úrovně u, u boku z) – pro zvýraznění. */
  readonly from: number;
  readonly to: number;
}

const segDist = (p: Vec2, a: Vec2, b: Vec2) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

/** Tažená kóta (posun kótovací čáry) nebo klik na ni. */
interface DimPress {
  readonly id: Id;
  readonly vertical: boolean;
  readonly offset0: number;
  readonly start: Vec2;
  readonly screen: Vec2;
}

export class SectionDimInput {
  private press0: DimPress | null = null;
  /** Řetěz cílů (pokyn uživatele 2026-12-12: řetězová kóta jako v půdorysu). */
  private chain: Pick[] = [];
  private hover: Pick | null = null;
  private mouse: Vec2 | null = null;
  /** Poloha usazované čáry po zarovnání na kótu poblíž (kóty 3). */
  private snap: SectionLineSnap | null = null;
  private cache: { model: Model; picks: Pick[] } | null = null;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly v: Viewport,
  ) {}

  get active(): boolean {
    return this.s.tool.id === 'dimension';
  }

  private picks(): Pick[] {
    const m = this.s.model;
    const sec = m.sections[this.sectionId];
    if (!sec) return [];
    if (this.cache?.model === m) return this.cache.picks;
    const big = 1e9;
    const levels = levelTargets(m, this.sectionId).map((t) => ({
      ref: t.ref,
      key: JSON.stringify(t.ref),
      vertical: true,
      at: t.z,
      from: Number.isFinite(t.u0) ? t.u0 : -big,
      to: Number.isFinite(t.u1) ? t.u1 : big,
    }));
    const sides = sideTargets(m, sec).map((t) => ({
      ref: t.ref,
      key: JSON.stringify(t.ref),
      vertical: false,
      at: t.u,
      from: t.z0,
      to: t.z1,
    }));
    this.cache = { model: m, picks: [...sides, ...levels] };
    return this.cache.picks;
  }

  /** Nejbližší cíl do 8 px; po prvním kliku jen stejného směru. */
  private pickAt(p: Vec2): Pick | null {
    const tol = this.v.px(SNAP_PX);
    let best: Pick | null = null;
    let bestD = tol;
    for (const t of this.picks()) {
      if (this.a && t.vertical !== this.a.vertical) continue;
      if (this.chain.some((c) => c.key === t.key)) continue;
      const along = t.vertical ? p.x : p.y;
      if (along < t.from - tol || along > t.to + tol) continue;
      const d = Math.abs((t.vertical ? p.y : p.x) - t.at);
      if (d <= bestD) [best, bestD] = [t, d];
    }
    return best ?? (this.a ? null : this.levelOnly(p, tol));
  }

  /** Úroveň podlaží kdekoli na výkrese (i mimo prvky). */
  private levelOnly(p: Vec2, tol: number): Pick | null {
    const t = levelTargetAt(levelTargets(this.s.model, this.sectionId), p.x, p.y, tol);
    return t
      ? { ref: t.ref, key: JSON.stringify(t.ref), vertical: true, at: t.z, from: -1e9, to: 1e9 }
      : null;
  }

  private get a(): Pick | null {
    return this.chain[0] ?? null;
  }

  /** Klik na cíl přidá do řetězu; klik do volna (od dvou cílů) řetěz usadí jedním krokem Zpět. */
  click(p: Vec2) {
    const hit = this.pickAt(p);
    if (hit) return void this.chain.push(hit);
    if (this.chain.length < 2) return;
    const [a, b, ...rest] = this.chain as [Pick, Pick, ...Pick[]];
    const line = this.lineSnap(p);
    const r = this.s.run('sectionDim.create', {
      sectionId: this.sectionId,
      a: a.ref,
      b: b.ref,
      ...(rest.length && { chain: rest.map((t) => t.ref) }),
      offset: line.offset,
    });
    if (r.ok) [this.chain, this.snap] = [[], null];
  }

  move(p: Vec2) {
    this.mouse = p;
    this.hover = this.pickAt(p);
    this.snap = this.chain.length > 1 && !this.hover ? this.lineSnap(p) : null;
  }

  /** Poloha čáry řetězu u kurzoru, zarovnaná na rovnoběžnou kótu poblíž (jako v půdorysu). */
  private lineSnap(p: Vec2): SectionLineSnap {
    const vertical = !!this.a?.vertical;
    const ats = this.chain.map((t) => t.at);
    return this.align(vertical, [Math.min(...ats), Math.max(...ats)], vertical ? p.x : p.y);
  }

  private align(vertical: boolean, span: [number, number], at: number, exclude: readonly Id[] = []) {
    const ex = new Set(exclude);
    return snapSectionDimLine(this.s.model, this.sectionId, vertical, span, at, this.v.px(SNAP_PX), ex);
  }

  /** Esc: poslední cíl řetězu zpět. */
  escape(): boolean {
    if (!this.chain.length) return false;
    this.chain.pop();
    return true;
  }

  /** Stisk na kótě: tažení kótovací čáry, nebo (bez tažení) klik na číslo. */
  press(hit: { id: Id; vertical: boolean; offset: number }, p: Vec2, screen: Vec2) {
    this.press0 = { id: hit.id, vertical: hit.vertical, offset0: hit.offset, start: p, screen };
  }

  /** Puštění: posun kótovací čáry (svislá po u, vodorovná po z); klik u čísla = změna hodnoty. */
  drop(m: Vec2 | null) {
    const d = this.press0;
    this.press0 = null;
    if (!d || !m) return;
    const delta = d.vertical ? m.x - d.start.x : m.y - d.start.y;
    if (Math.abs(delta) > this.v.px(3)) {
      const offset = this.dragOffset(d, d.offset0 + delta);
      return void this.s.run('sectionDim.update', { dimId: d.id, offset });
    }
    this.editValue(d);
  }

  /** Tažená čára se zarovná na rovnoběžnou kótu poblíž (sama sebe ani svou řadu nepočítá). */
  private dragOffset(d: DimPress, at: number): number {
    const sec = this.s.model.sections[this.sectionId];
    const dim = this.s.model.sectionDims[d.id];
    const pts = sec && dim ? sectionDimPoints(this.s.model, sec, dim) : null;
    if (!pts || !dim) return at;
    // Vlastní řada (díly téhož řetězu na stejné čáře) se nepočítá – díl jde od řetězu odtáhnout.
    const own = Object.values(this.s.model.sectionDims)
      .filter((x) => x.sectionId === dim.sectionId && x.orientation === dim.orientation)
      .filter((x) => x.offset === d.offset0)
      .map((x) => x.id);
    const [a, b] = d.vertical ? [pts[0].y, pts[1].y] : [pts[0].x, pts[1].x];
    return this.align(d.vertical, [Math.min(a, b), Math.max(a, b)], at, own).offset;
  }

  /** Pole hodnoty kóty, když se kliklo u čísla (střed kótovací čáry). */
  private editValue(d: DimPress) {
    const m = this.s.model;
    const [sec, dim] = [m.sections[this.sectionId], m.sectionDims[d.id]];
    const pts = sec && dim ? sectionDimPoints(m, sec, dim) : null;
    const value = sec && dim ? sectionDimValue(m, sec, dim) : null;
    if (!pts || !dim || value === null) return;
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    if (Math.hypot(d.start.x - mid.x, d.start.y - mid.y) > this.v.px(40)) return;
    const owner = (r: typeof dim.a) => (r.kind === 'side' || r.kind === 'edge' ? r.elementId : '');
    const sel = this.s.selection.beams;
    const moveRef = sel.includes(owner(dim.a)) && !sel.includes(owner(dim.b)) ? 'a' : undefined;
    this.s.valueEdit = {
      at: d.screen,
      value: formatLength(value),
      commit: (text) => {
        const v = parseNumber(text);
        if (v > 0)
          this.s.run('sectionDim.setValue', { dimId: dim.id, value: v, ...(moveRef && { moveRef }) });
      },
    };
  }

  /** Kóta v řezu pod kurzorem (do 6 px od kótovací čáry, jako výběr v půdorysu). */
  hit(p: Vec2): { id: Id; vertical: boolean; offset: number } | null {
    const sec = this.s.model.sections[this.sectionId];
    if (!sec) return null;
    for (const d of Object.values(this.s.model.sectionDims)) {
      if (d.sectionId !== sec.id) continue;
      const pts = sectionDimPoints(this.s.model, sec, d);
      if (pts && segDist(p, pts[0], pts[1]) <= this.v.px(HIT_PX))
        return { id: d.id, vertical: d.orientation === 'vertical', offset: d.offset };
    }
    return null;
  }

  overlay(r: RenderContext) {
    const line = (a: Vec2, b: Vec2, dashed: boolean): Primitive => ({
      kind: 'line',
      points: [a, b],
      closed: false,
      stroke: { pen: 1, color: AUX, lineType: dashed ? 'dashed' : 'solid' },
      source: { role: 'náhled' },
    });
    const mark = (t: Pick) => {
      const m = this.mouse;
      const lo = Math.max(t.from, (t.vertical ? (m?.x ?? 0) : (m?.y ?? 0)) - this.v.px(300));
      const hi = Math.min(t.to, (t.vertical ? (m?.x ?? 0) : (m?.y ?? 0)) + this.v.px(300));
      return t.vertical
        ? line({ x: lo, y: t.at }, { x: hi, y: t.at }, true)
        : line({ x: t.at, y: lo }, { x: t.at, y: hi }, true);
    };
    const prims = [...this.chain, this.hover].filter((t): t is Pick => !!t).map(mark);
    const m = this.mouse;
    const ats = this.chain.map((t) => t.at);
    if (this.a && ats.length > 1 && m) {
      const [lo, hi] = [Math.min(...ats), Math.max(...ats)];
      const c = this.snap?.offset ?? (this.a.vertical ? m.x : m.y);
      prims.push(
        this.a.vertical
          ? line({ x: c, y: lo }, { x: c, y: hi }, false)
          : line({ x: lo, y: c }, { x: hi, y: c }, false),
      );
      // Vodítko zarovnání přes obě kóty (jako v půdorysu).
      const g = this.snap?.guide;
      if (g) prims.push(line(g[0], g[1], true));
    }
    for (const p of prims) drawPrimitive(r, p, AUX);
  }
}
