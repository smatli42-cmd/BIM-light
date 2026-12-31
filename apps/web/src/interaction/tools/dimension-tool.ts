// Nástroj Kóta (pravidla-interakce, kóty 2, 3, 7, 11; základ 25): klikají se líce, každý jen jednou;
// od druhého líce vzniká řada kót, která se celá nese na myši. Klik do prázdna řadu usadí a ukončí,
// Shift+klik líc přeskočí úsek, Esc řadu nechá na místě. Kóty vzniknou až kliknutím (jeden krok Undo).
// Desky D4: kótovat jde i hrany a rohy obrysu desky a otvoru v desce. 2D kresba (připomínka uživatele
// 2026-12-01): body a hrany čar jako u desky; klik na úsek a do volna = délka (u oblouku poloměr / průměr).
import {
  dimensionPair,
  facePath,
  pointAt,
  type DimRef,
  type FaceHit,
  type FaceRef,
  findWall,
  isOutlineRef,
  pickOutlineRef,
  pickFace,
  pickOpeningEdge,
  selectableWallGeometry,
} from '@bim-light/core';
import { FACE_PX, type Session } from '../../session/session.ts';
import { WholeWallPick } from './whole-wall-pick.ts';
import { commitDrafts, draftOf, placeDrafts, type DraftItem, type Placed } from '../placing.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

/** Kótovat jde líce i čela volných konců stěn (čelo = nepřipojený konec). */
const DIM_EDGES = ['ref', 'opp', 'start', 'end'] as const;

const same = (a: DimRef, b: DimRef) => JSON.stringify(a) === JSON.stringify(b);
/** Líc obloukové stěny (ne hrana otvoru): klik do volna pak dá poloměr / průměr. */
function isArcFace(s: Session, r: FaceRef): boolean {
  const p = findWall(s.model, r.wallId)?.path;
  return (
    !r.openingId &&
    (r.face === 'ref' || r.face === 'opp') &&
    !!p &&
    p.kind === 'arc' &&
    Math.abs(p.bulge) > 1e-9
  );
}

/** Délková kóta po kliku do volna: oblouková stěna (poloměr / průměr), úsek 2D kresby (délka, u oblouku volba). */
function radialOf(s: Session, ref: DimRef): DraftItem | null {
  if (!isOutlineRef(ref))
    return isArcFace(s, ref) ? { kind: 'length', ref, measure: s.options.arcDim } : null;
  if (ref.outline !== 'draft' || ref.edge === undefined) return null;
  const p = facePath(s.model, ref);
  const arc = p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;
  return { kind: 'length', ref, measure: arc ? s.options.arcDim : 'arc' };
}

type Hit = FaceHit | { readonly ref: DimRef; readonly distance: number };
const refOf = (h: Hit): DimRef => ('ref' in h ? h.ref : faceRefOf(h));
const faceRefOf = (f: FaceHit): FaceRef => ({
  wallId: f.wallId,
  face: f.face,
  ...(f.openingId ? { openingId: f.openingId } : {}),
});

/** Roh desky (značka křížku u kurzoru). */
const cornerAt = (s: Session, r: DimRef) => pointAt(facePath(s.model, r), 0.5);

export class DimensionTool implements Tool {
  readonly id = 'dimension';
  private prev: DimRef | null = null;
  private used: DimRef[] = [];
  private items: DraftItem[] = [];
  private placed: Placed | null = null;
  /** Poloměr / průměr: první klik na oblouk, druhý do volna (hlášení uživatele 2026-11-26). */
  private radial: DraftItem | null = null;
  private readonly whole: WholeWallPick;
  private hover: Hit | null = null;
  /** Stavy řady před každým přidaným lícem (Backspace vrací po jednom). */
  private back: object[] = [];

  constructor(private readonly s: Session) {
    this.whole = new WholeWallPick(s);
  }

  /** Režim „Celou stěnu“ (volba v info boxu nástroje). */
  private get wallMode(): boolean {
    return this.s.options.dimPick === 'wall';
  }

  hint(): string {
    if (this.wallMode) return this.whole.hint();
    if (!this.prev)
      return 'Klikni na první líc, čelo volného konce, hranu otvoru, hranu či roh desky, nebo 2D čáru či její bod.';
    if (this.radial && !this.items.length)
      return 'Klik do volna = poloměr / průměr (volba v info boxu); druhý líc nebo hrana = vzdálenost.';
    if (!this.items.length) return 'Klikni na druhý rovnoběžný líc (u obloukové stěny hranu přes stěnu).';
    return 'Další líc přidá kótu do řady, Shift+klik úsek přeskočí. Klik do prázdna řadu usadí, Esc ji nechá na místě.';
  }

  /** Líc, čelo, hrana otvoru (i bouraného otvoru a niky), nebo hrana / roh desky – nejbližší v toleranci. */
  private face(p: PointerInfo): Hit | null {
    const tol = this.s.viewport.px(FACE_PX);
    const wall = pickFace(selectableWallGeometry(this.s.model, this.s.view), p.world, tol, DIM_EDGES);
    const edge = pickOpeningEdge(this.s.model, this.s.view, p.world, tol);
    const own = edge && (!wall || edge.distance <= wall.distance) ? edge : wall;
    const slab = pickOutlineRef(this.s.model, this.s.view, p.world, tol);
    // Roh desky má přednost (bod); hrana desky jen když je blíž než líc stěny (desky leží pod stěnami).
    if (slab && (slab.ref.vertex !== undefined || !own || slab.distance < own.distance)) return slab;
    return own;
  }

  move(p: PointerInfo) {
    if (this.wallMode) return this.whole.move(p);
    this.hover = this.face(p);
    if (this.radial && !this.items.length)
      this.placed = placeDrafts(this.s, [draftOf(this.radial, 0, this.s.storeyId)], p.world, true);
    if (this.items.length && this.placed)
      this.placed = placeDrafts(this.s, this.placed.drafts, p.world, p.alt);
  }

  down(p: PointerInfo) {
    if (this.wallMode) {
      this.whole.down(p);
      return;
    }
    const f = p.button === 0 ? this.face(p) : null;
    if (!f) {
      if (this.items.length) this.finish(p);
      else if (this.radial && this.placed) {
        commitDrafts(this.s, [this.radial], this.placed);
        this.reset();
      } else if (this.prev && p.button === 0) this.s.toast('Klikni na druhý líc; Esc kótu zruší.', 'bad');
      else this.reset();
      return;
    }
    const ref = refOf(f);
    if (this.used.some((u) => same(u, ref)))
      return this.s.toast('Tento líc už v řadě je; každý líc jen jednou.', 'bad');
    if (!this.prev) {
      this.remember();
      this.prev = ref;
      this.used = [ref];
      this.radial = radialOf(this.s, ref);
      return;
    }
    if (p.shift && this.items.length) {
      this.remember();
      this.prev = ref;
      this.used = [...this.used, ref];
      return;
    }
    this.add(ref, p);
  }

  private add(ref: DimRef, p: PointerInfo) {
    const prev = this.prev as DimRef;
    const pair = dimensionPair(this.s.model, prev, ref, p.world);
    if (!pair) {
      this.s.toast(
        'Kótovat jde rovnoběžné líce, nebo hrany přes obloukovou stěnu (délka po oblouku).',
        'bad',
      );
      return;
    }
    this.remember();
    this.radial = null;
    this.items = [...this.items, { kind: 'linear', ownerRef: 1, ...pair }];
    this.prev = ref;
    this.used = [...this.used, ref];
    const drafts = this.items.map((it, i) => draftOf(it, i, this.s.storeyId));
    this.placed = placeDrafts(this.s, drafts, p.world, true);
  }

  private finish(p: PointerInfo | null) {
    if (p && this.placed) this.placed = placeDrafts(this.s, this.placed.drafts, p.world, p.alt);
    if (this.placed && this.items.length) commitDrafts(this.s, this.items, this.placed);
    this.reset();
  }

  private remember() {
    const { prev, used, items, placed, radial } = this;
    this.back.push({ prev, used, items, placed, radial });
  }

  private reset() {
    this.back = [];
    this.radial = null;
    this.prev = null;
    this.used = [];
    this.items = [];
    this.placed = null;
  }

  up() {}

  /** Backspace ubere poslední líc, Enter řadu usadí u kurzoru (standard ručního kreslení 2.12). */
  key(k: KeyInfo): boolean {
    if (this.wallMode) return false;
    if (k.key === 'Enter' && this.items.length) return (this.finish(null), true);
    const before = k.key === 'Backspace' ? this.back.pop() : undefined;
    if (before) Object.assign(this, before);
    return !!before;
  }

  drawing = () => (this.wallMode ? this.whole.active : !!this.prev);

  escape(): boolean {
    if (this.wallMode) return this.whole.escape();
    if (!this.prev) return false;
    this.finish(null);
    return true;
  }

  overlay(): Overlay {
    if (this.wallMode) return this.whole.overlay();
    const faces = [...this.used];
    if (this.hover) faces.push(refOf(this.hover));
    const pl = this.placed;
    const markers = faces.flatMap((f) =>
      isOutlineRef(f) && f.vertex !== undefined ? [cornerAt(this.s, f)] : [],
    );
    return { faces, markers, draftDims: pl?.drafts ?? [], guides: pl?.guide ? [pl.guide] : [] };
  }

  tracker(): TrackerField[] | null {
    return null;
  }
}
