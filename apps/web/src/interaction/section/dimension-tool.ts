// Nástroj Kóta v okně řezu (hlášení uživatele 2026-11-27; Revit / Archicad kóta v řezu): klik na úroveň
// (podlaží, horní / spodní hrana či osa prvku nebo dílce) nebo bok, další kliky na cíle stejného směru tvoří
// řetěz (pokyn uživatele 2026-12-12, jako v půdorysu); klik do volna řetěz usadí, Esc vrátí poslední cíl.
// Od prvního kliku jde z cíle živá kóta ke kurzoru, nad dalším cílem budoucí míra (pokyn uživatele 2026-12-31).
// Úroveň a vrstva desky = svislá kóta výšek, bok a vrstva stěny = vodorovná kóta po výkrese, rovnoběžné šikmé čáry
// střechy = kolmo k nim (Tab nebo panel: svisle, vodorovně). Jen příkaz sectionDim.create.
import {
  drawSectionDimParts,
  levelTargetAt,
  type Primitive,
  type SectionDimOrientation,
  type SectionLineSnap,
  type Vec2,
} from '@bim-light/core';
import { SLOPE_DIM_DIRS } from '../../session/opening-defaults.ts';
import type { KeyInfo, PointerInfo } from '../types.ts';
import * as dc from './dim-chain.ts';
import type { DimTarget, DimTargets } from './dim-chain.ts';
import { alongPair } from './dim-end.ts';
import { DIM_SNAP_PX } from './dims.ts';
import { lineOf, type SectionOverlay, type SectionTool } from './prims.ts';
import type { SectionSpace } from './space.ts';

/** Délka zvýrazněného cíle na každou stranu od kurzoru (px). */
const MARK_PX = 300;

export class SectionDimensionTool implements SectionTool {
  readonly id = 'dimension';
  private chain: DimTarget[] = [];
  private hover: DimTarget | null = null;
  private mouse: Vec2 | null = null;
  /** Cíl, který s prvním klikem kótovat nejde (jiný směr). */
  private barred: DimTarget | null = null;
  private spots: Vec2[] = [];
  /** Poloha usazované čáry po zarovnání na kótu poblíž (kóty 3). */
  private line: SectionLineSnap | null = null;
  private cache: DimTargets | null = null;
  /** Hranice u čáry vrstvy, mezi kterými přepíná Tab, a kolikátá z nich platí. */
  private twins: readonly DimTarget[] = [];
  private turnTwin = 0;

  constructor(private readonly sp: SectionSpace) {}

  hint(): string {
    if (this.hover && this.twins.length > 1) return 'Čára vrstvy. Tab vezme druhou hranici hned vedle.';
    const tab = this.chain.some(dc.isSloped) ? ' Tab mění směr (kolmo / svisle / vodorovně).' : '';
    if (this.barred) return 'Tento cíl s vybraným kótovat nejde: má jiný směr.';
    if (this.chain.length > 1)
      return `Klikni na další cíl, nebo do volna = poloha kóty.${tab} Esc vrátí cíl.`;
    if (this.chain.length)
      return `Klikni na druhou úroveň, bok nebo vrstvu stejného směru.${tab} Esc vrátí cíl.`;
    return 'Klikni na úroveň (podlaží, hrana prvku), bok prvku, hranici vrstev nebo šikmý líc. Esc ukončí.';
  }

  private data(): DimTargets {
    if (this.cache?.model !== this.sp.s.model) this.cache = dc.dimTargets(this.sp);
    return this.cache as DimTargets;
  }

  /** Nejbližší cíl do 8 px; po prvním kliku jen takový, se kterým jde řetěz měřit. */
  private targetAt(p: Vec2): DimTarget | null {
    const locked = this.chain.length > 1 ? dc.chainDirection(this.sp, this.chain) : null;
    const best = this.nearest(p, (t) => {
      if (!this.chain.length) return true;
      const o = dc.chainDirection(this.sp, [...this.chain, t]);
      return !!o && (!locked || o === locked);
    });
    if (best || this.chain.length) return best && this.paired(best);
    // Úroveň podlaží kdekoli na výkrese (i mimo prvky).
    const lv = levelTargetAt(this.data().levels, p.x, p.y, this.sp.px(DIM_SNAP_PX));
    if (!lv) return null;
    const t = dc.ofLevel(lv);
    return { ...t, a: { x: -dc.BIG, y: t.a.y }, b: { x: dc.BIG, y: t.b.y } };
  }

  /** U hřebene se kryjí konce obou rovin střechy: vezme se dvojice, která leží na téže šikmině. */
  private paired(t: DimTarget): DimTarget {
    const [first] = this.chain;
    if (!first) return t;
    const [a, b] = alongPair(this.sp, this.data().targets, first, t, this.chain.length > 1);
    this.chain[0] = a;
    return b;
  }

  /** Nejbližší cíl, který v řetězu není a vyhovuje `fits`; při shodě má přednost hrana před vrstvou. */
  private nearest(p: Vec2, fits: (t: DimTarget) => boolean): DimTarget | null {
    this.twins = [];
    const near = this.data()
      .targets.flatMap((t, i) => {
        const d = this.chain.some((c) => c.key === t.key) ? null : dc.targetDistance(this.sp, t, p);
        return d === null ? [] : [{ t, d, i }];
      })
      .sort((x, y) => x.d - y.d || y.i - x.i);
    // Táž hranice podruhé (deska přerušená prostupem) by dala kótu 0.
    const usable = (t: DimTarget) => {
      const at = dc.targetIn(this.sp, t, p);
      return !this.chain.some((c) => dc.sameRef(c, at)) && fits(at);
    };
    const first = near.findIndex(({ t }) => usable(t));
    if (first < 0) return null;
    const twins = dc.markedTwins(
      this.sp,
      near.slice(first).map(({ t }) => t),
    );
    this.twins = twins.length ? twins.filter(usable) : twins;
    if (this.twins.length < 2) this.turnTwin = 0;
    const t = this.twins[this.turnTwin % (this.twins.length || 1)] ?? near[first]?.t;
    return t ? dc.targetIn(this.sp, t, p) : null;
  }

  move(p: PointerInfo) {
    this.mouse = p.world;
    this.hover = this.targetAt(p.world);
    const one = this.chain.length === 1 && !this.hover;
    this.barred = one ? this.nearest(p.world, () => true) : null;
    this.line = this.chain.length > 1 && !this.hover ? this.lineAt(p.world) : null;
  }

  /** Klik na cíl přidá do řetězu; klik do volna (od dvou cílů) řetěz usadí jedním krokem Zpět. */
  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const hit = this.targetAt(p.world);
    if (hit) return this.take(hit, p.world);
    this.place(p.world);
  }

  private take(t: DimTarget, p: Vec2) {
    this.chain.push(t);
    this.spots.push(dc.spotOn(t, p));
    [this.hover, this.barred] = [null, null];
    [this.twins, this.turnTwin] = [[], 0];
  }

  /** Usadí řetěz s čárou u bodu `at`; bez dvou cílů nic. */
  private place(at: Vec2) {
    const o = dc.chainDirection(this.sp, this.chain);
    if (this.chain.length < 2 || !o) return;
    const [a, b, ...chain] = dc.chainRefs(this.sp, this.chain, o);
    const r = this.sp.s.run('sectionDim.create', {
      sectionId: this.sp.sectionId,
      ...{ a, b },
      ...(chain.length && { chain }),
      ...(this.chain.some(dc.isSloped) && { orientation: o }),
      offset: dc.chainLine(this.sp, this.chain, o, at).offset,
    });
    if (r.ok) [this.chain, this.spots, this.line] = [[], [], null];
  }

  /** Poloha čáry řetězu u kurzoru, zarovnaná na rovnoběžnou kótu poblíž (jako v půdorysu). */
  private lineAt(p: Vec2): SectionLineSnap | null {
    const o = dc.chainDirection(this.sp, this.chain);
    return o && dc.chainLine(this.sp, this.chain, o, p);
  }

  up() {}
  /**
   * Backspace ubere poslední cíl, Enter řetěz usadí u kurzoru (standard ručního kreslení 2.12), Tab u šikmé čáry mění
   * směr měření.
   */
  key = (k: KeyInfo) => {
    if (k.key === 'Tab') return this.nextTwin(k.shift) || this.turn(k.shift);
    if (k.key !== 'Enter' || this.chain.length < 2 || !this.mouse)
      return k.key === 'Backspace' && this.escape();
    this.place(this.mouse);
    return true;
  };

  /** Druhá hranice hned vedle čáry vrstvy (dvě hrany fólie myš nerozliší). */
  private nextTwin(back: boolean): boolean {
    const n = this.twins.length;
    if (!this.hover || !this.mouse || n < 2) return false;
    this.turnTwin = (this.turnTwin + (back ? n - 1 : 1)) % n;
    this.hover = this.targetAt(this.mouse);
    this.sp.s.changed();
    return true;
  }

  /** Další směr, který výsledek opravdu změní (volba zůstane i pro další kóty, panel ji ukazuje). */
  private turn(back: boolean): boolean {
    if (!this.chain.some(dc.isSloped)) return false;
    const { options } = this.sp.s;
    const was = dc.chainDirection(this.sp, this.chain);
    const from = SLOPE_DIM_DIRS.indexOf(was ?? 'auto');
    const n = SLOPE_DIM_DIRS.length;
    for (let i = 1; i < n; i++) {
      const next = SLOPE_DIM_DIRS[(from + (back ? n - i : i)) % n] ?? 'auto';
      if (next === 'auto') continue;
      options.slopeDimDir = next;
      if (dc.chainDirection(this.sp, this.chain) === next) break;
    }
    if (this.mouse && this.chain.length > 1) this.line = this.lineAt(this.mouse);
    this.sp.s.changed();
    return true;
  }

  tracker = () => null;

  drawing = () => this.chain.length > 0;

  escape(): boolean {
    [this.barred, this.line] = [null, null];
    this.spots.pop();
    return !!this.chain.pop();
  }

  overlay(): SectionOverlay {
    const m = this.mouse;
    if (!m) return {};
    const { hover, barred, line } = this;
    const mark = (t: DimTarget, at: Vec2) => dc.targetMark(t, at, this.sp.px(MARK_PX));
    const prims: Primitive[] = hover ? [lineOf(mark(hover, m), 'náhled', true)] : [];
    if (this.chain.length) prims.push(...this.live(m));
    // Vodítko zarovnání přes obě kóty (jako v půdorysu).
    if (line?.guide) prims.push(lineOf(line.guide, 'náhled', true));
    // Vybrané cíle drží u místa kliknutí, nejdou za myší.
    const strong = this.chain.map((t, i) => mark(t, this.spots[i] ?? m));
    return { prims, strong, picks: this.spots, barred: barred ? [mark(barred, m)] : [] };
  }

  /** Živá kóta: s jedním cílem ke kurzoru nebo k cíli pod ním, od dvou řetěz nesený na myši. */
  private live(m: Vec2): Primitive[] {
    const { s, sec } = this.sp;
    const [first, second] = this.chain;
    const chain = second || !this.hover ? this.chain : [...this.chain, this.hover];
    const o: SectionDimOrientation | null = dc.chainDirection(this.sp, chain);
    if (!sec || !first || !o) return [];
    if (chain.length > 1)
      return drawSectionDimParts(
        s.model,
        sec,
        o,
        dc.chainParts(this.sp, chain, o, m, this.line?.offset ?? dc.rawLine(chain, o, m)),
      );
    const part = dc.openPart(this.sp, first, o, m);
    return part ? drawSectionDimParts(s.model, sec, o, [part]) : [];
  }
}
