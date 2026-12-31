// Nástroj Kóta v okně řezu (hlášení uživatele 2026-11-27; Revit / Archicad kóta v řezu): klik na úroveň
// (podlaží, horní / spodní hrana či osa prvku nebo dílce) nebo bok, další kliky na cíle stejného směru tvoří
// řetěz (pokyn uživatele 2026-12-12, jako v půdorysu); klik do volna řetěz usadí, Esc vrátí poslední cíl.
// Od prvního kliku jde z cíle živá kóta ke kurzoru, nad dalším cílem budoucí míra (pokyn uživatele 2026-12-31).
// Úroveň = svislá kóta výšek, bok = vodorovná kóta po výkrese. Jen příkaz sectionDim.create.
import {
  drawSectionDimRow,
  levelTargetAt,
  levelTargets,
  sideTargets,
  type LevelTarget,
  type Model,
  type Primitive,
  type SectionDimRef,
  type SectionLineSnap,
  type Vec2,
} from '@bim-light/core';
import type { KeyInfo, PointerInfo } from '../types.ts';
import { alignDimLine, DIM_SNAP_PX } from './dims.ts';
import { lineOf, type SectionOverlay, type SectionTool } from './prims.ts';
import type { SectionSpace } from './space.ts';

/** Bez konce: úroveň podlaží jde přes celý výkres. */
const BIG = 1e9;
/** Délka zvýrazněného cíle na každou stranu od kurzoru (px). */
const MARK_PX = 300;

/** Cíl kóty: odkaz, směr kóty a souřadnice (z u úrovně, u u boku). */
interface Target {
  readonly ref: SectionDimRef;
  /** Klíč odkazu (porovnání v řetězu bez převodu při každém pohybu myši). */
  readonly key: string;
  readonly vertical: boolean;
  readonly at: number;
  /** Rozsah, kde cíl leží (u úrovně u, u boku z) – pro zvýraznění. */
  readonly from: number;
  readonly to: number;
}

const ofLevel = (t: LevelTarget): Target => ({
  ref: t.ref,
  key: JSON.stringify(t.ref),
  vertical: true,
  at: t.z,
  from: Number.isFinite(t.u0) ? t.u0 : -BIG,
  to: Number.isFinite(t.u1) ? t.u1 : BIG,
});

export class SectionDimensionTool implements SectionTool {
  readonly id = 'dimension';
  private chain: Target[] = [];
  private hover: Target | null = null;
  private mouse: Vec2 | null = null;
  /** Cíl jiného směru pod kurzorem po prvním kliku: kótovat s prvním nejde. */
  private barred: Target | null = null;
  private spots: Vec2[] = [];
  /** Poloha usazované čáry po zarovnání na kótu poblíž (kóty 3). */
  private line: SectionLineSnap | null = null;
  private cache: { model: Model; levels: LevelTarget[]; targets: Target[] } | null = null;

  constructor(private readonly sp: SectionSpace) {}

  hint(): string {
    if (this.barred) return 'Tento cíl s vybraným kótovat nejde: má jiný směr.';
    if (this.chain.length > 1) return 'Klikni na další cíl, nebo do volna = poloha kóty. Esc vrátí cíl.';
    if (this.chain.length) return 'Klikni na druhou úroveň nebo bok stejného směru. Esc vrátí cíl.';
    return 'Klikni na úroveň (podlaží, hrana prvku) nebo na bok prvku. Esc ukončí.';
  }

  private data() {
    const { s, sec, sectionId } = this.sp;
    const model = s.model;
    if (this.cache?.model === model) return this.cache;
    // Čára terénu není hrana prvku: délková kóta se jí nedrží.
    const levels = levelTargets(model, sectionId).filter((t) => t.ref.kind !== 'ground');
    const sides = sec ? sideTargets(model, sec) : [];
    const ofSide = (t: (typeof sides)[number]): Target => ({
      ref: t.ref,
      key: JSON.stringify(t.ref),
      vertical: false,
      at: t.u,
      from: t.z0,
      to: t.z1,
    });
    return (this.cache = { model, levels, targets: [...sides.map(ofSide), ...levels.map(ofLevel)] });
  }

  /** Nejbližší cíl do 8 px; po prvním kliku jen stejného směru. */
  private targetAt(p: Vec2): Target | null {
    const first = this.chain[0];
    const best = this.nearest(p, first?.vertical ?? null);
    if (best || first) return best;
    // Úroveň podlaží kdekoli na výkrese (i mimo prvky).
    const lv = levelTargetAt(this.data().levels, p.x, p.y, this.sp.px(DIM_SNAP_PX));
    return lv ? { ...ofLevel(lv), from: -BIG, to: BIG } : null;
  }

  /** Nejbližší cíl, který v řetězu není; `vertical` null = obou směrů. */
  private nearest(p: Vec2, vertical: boolean | null): Target | null {
    const tol = this.sp.px(DIM_SNAP_PX);
    let best: Target | null = null;
    let bestD = tol;
    for (const t of this.data().targets) {
      if (vertical !== null && t.vertical !== vertical) continue;
      if (this.chain.some((c) => c.key === t.key)) continue;
      const along = t.vertical ? p.x : p.y;
      if (along < t.from - tol || along > t.to + tol) continue;
      const d = Math.abs((t.vertical ? p.y : p.x) - t.at);
      if (d <= bestD) [best, bestD] = [t, d];
    }
    return best;
  }

  move(p: PointerInfo) {
    this.mouse = p.world;
    this.hover = this.targetAt(p.world);
    const one = this.chain.length === 1 && !this.hover;
    this.barred = one ? this.nearest(p.world, !this.chain[0]?.vertical) : null;
    this.line = this.chain.length > 1 && !this.hover ? this.lineAt(p.world) : null;
  }

  /** Klik na cíl přidá do řetězu; klik do volna (od dvou cílů) řetěz usadí jedním krokem Zpět. */
  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const hit = this.targetAt(p.world);
    if (hit) return this.take(hit, p.world);
    this.place(p.world);
  }

  private take(t: Target, p: Vec2) {
    this.chain.push(t);
    this.spots.push(t.vertical ? { x: p.x, y: t.at } : { x: t.at, y: p.y });
    [this.hover, this.barred] = [null, null];
  }

  /** Usadí řetěz s čárou u bodu `at`; bez dvou cílů nic. */
  private place(at: Vec2) {
    const [a, b, ...rest] = this.chain;
    if (!a || !b) return;
    const r = this.sp.s.run('sectionDim.create', {
      sectionId: this.sp.sectionId,
      a: a.ref,
      b: b.ref,
      ...(rest.length && { chain: rest.map((t) => t.ref) }),
      offset: this.lineAt(at).offset,
    });
    if (r.ok) [this.chain, this.spots, this.line] = [[], [], null];
  }

  /** Rozsah řetězu ve směru kóty. */
  private get span(): [number, number] {
    const ats = this.chain.map((t) => t.at);
    return [Math.min(...ats), Math.max(...ats)];
  }

  /** Poloha čáry řetězu u kurzoru, zarovnaná na rovnoběžnou kótu poblíž (jako v půdorysu). */
  private lineAt(p: Vec2): SectionLineSnap {
    const vertical = !!this.chain[0]?.vertical;
    return alignDimLine(this.sp, vertical, this.span, vertical ? p.x : p.y);
  }

  up() {}
  /** Backspace ubere poslední cíl, Enter řetěz usadí u kurzoru (standard ručního kreslení 2.12). */
  key = (k: KeyInfo) => {
    if (k.key !== 'Enter' || this.chain.length < 2 || !this.mouse)
      return k.key === 'Backspace' && this.escape();
    this.place(this.mouse);
    return true;
  };
  tracker = () => null;

  drawing = () => this.chain.length > 0;

  escape(): boolean {
    [this.barred, this.line] = [null, null];
    this.spots.pop();
    return !!this.chain.pop();
  }

  /** Zvýrazněný cíl: čárkovaně kolem kurzoru. */
  private mark(t: Target, m: Vec2): Vec2[] {
    const c = t.vertical ? m.x : m.y;
    const lo = Math.max(t.from, c - this.sp.px(MARK_PX));
    const hi = Math.min(t.to, c + this.sp.px(MARK_PX));
    const at = (v: number): Vec2 => (t.vertical ? { x: v, y: t.at } : { x: t.at, y: v });
    return [at(lo), at(hi)];
  }

  overlay(): SectionOverlay {
    const m = this.mouse;
    if (!m) return {};
    const { hover, barred, line } = this;
    const first = this.chain[0];
    const prims: Primitive[] = hover ? [lineOf(this.mark(hover, m), 'náhled', true)] : [];
    if (first) prims.push(...this.live(first, m));
    // Vodítko zarovnání přes obě kóty (jako v půdorysu).
    if (line?.guide) prims.push(lineOf(line.guide, 'náhled', true));
    // Vybrané cíle drží u místa kliknutí, nejdou za myší.
    const strong = this.chain.map((t, i) => this.mark(t, this.spots[i] ?? m));
    return { prims, strong, picks: this.spots, barred: barred ? [this.mark(barred, m)] : [] };
  }

  /** Živá kóta: s jedním cílem ke kurzoru nebo k cíli pod ním, od dvou řetěz nesený na myši. */
  private live(first: Target, m: Vec2): Primitive[] {
    const { s, sec } = this.sp;
    if (!sec) return [];
    const v = first.vertical;
    const ats = this.chain.map((t) => t.at);
    if (ats.length === 1) ats.push(this.hover?.at ?? first.at + Math.round((v ? m.y : m.x) - first.at));
    return drawSectionDimRow(s.model, sec, v, ats, this.line?.offset ?? (v ? m.x : m.y));
  }
}
