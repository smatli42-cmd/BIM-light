// Zásahy myší do ovládacích prvků výkresu: trvalé kóty (čára, číslo, zámek), dočasné kóty,
// kolečka, trojúhelník délky a uzly vybrané stěny. Vše v px, počítá se ze stavu (ne z kreslení).
import {
  add,
  mid,
  type Dimension,
  type DimensionPlacement,
  dormerOf,
  findBeam,
  findRoof,
  findSlab,
  findWall,
  type Id,
  mul,
  type PathEnd,
  pointAt,
  type Vec2,
  type Wall,
  wallGeometry,
  wallOutward,
  viewDimensionLayouts,
  wallDrawProblem,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { footingGripViews } from './footing-grips.ts';
import { ceilingGripViews } from './tools/select/ceiling-ops.ts';
import { roomLeaderGrips } from './tools/select/room-leader-mode.ts';
import { inRect, near, screenText, segDist, type ScreenRect } from './screen.ts';
import { tempDimViews, type TempDimView } from './temp-layout.ts';
import { taperGrips, type TaperGrip } from './tools/select/taper-mode.ts';
import { wallOutlineGrips } from './tools/select/outline-vertex-mode.ts';
import { cabinetGripViews } from './tools/select/cabinet-ops.ts';
import { sharedEndGripViews } from './tools/select/shared-end-mode.ts';
import { selectedDormerGrips } from './dormer-grips.ts';
import { railingGripViews } from './tools/select/railing-ops.ts';
import { stairGripPoints } from './tools/select/stair-grips.ts';
import { windowFlipGrips, type WindowFlipGrip } from './tools/select/window-flip.ts';

export interface PermDimView {
  readonly id: Id;
  readonly dim: Dimension;
  readonly segs: readonly (readonly [Vec2, Vec2])[];
  readonly textRect: ScreenRect;
  readonly lock: Vec2;
  readonly locked: boolean;
}

export interface GripView {
  readonly wallId: Id;
  /**
   * Uzel na konci, kolečko uprostřed (tažení = zakřivení, Z5), nebo dvojitá šipka překlopení (klik
   * převrátí stranu stěny kolem referenční čáry; stejné šipky později u dveří a dalších prvků).
   */
  readonly end: PathEnd | 'mid' | 'flip' | TaperGrip;
  readonly at: Vec2;
  /** Směr šipek překlopení v px (kolmo na stěnu). */
  readonly dir?: Vec2;
}

type SlabGripKind =
  | 'slab'
  | 'hole'
  | 'roof'
  | 'beam'
  | 'dormer'
  | 'roomLeader'
  | 'wallOutline'
  | 'stair'
  | 'railing'
  | 'cabinet'
  | 'sharedEnd'
  | 'footing'
  | 'ceiling'
  | 'ceilingLevel';

/** Uzel obrysu jediné vybrané desky (D2), otvoru v desce (D3), střechy, nebo konec osy trámu (S4a). */
export interface SlabGripView {
  readonly kind: SlabGripKind;
  readonly id: Id;
  readonly index: number;
  /** Uzel obrysu, nebo kolečko uprostřed hrany (jen střecha – posun hrany). */
  readonly end: 'vertex' | 'mid';
  readonly at: Vec2;
}

export type Hit =
  | { readonly kind: 'pin' | 'temp-text' | 'temp-line' | 'len-end'; readonly temp: TempDimView }
  | { readonly kind: 'lock' | 'dim-text' | 'dim-line'; readonly dim: PermDimView }
  | { readonly kind: 'grip'; readonly grip: GripView }
  | { readonly kind: 'window-flip'; readonly grip: WindowFlipGrip }
  | { readonly kind: 'slab-vertex'; readonly grip: SlabGripView };

/** Rozložení trvalé kóty v px (číslo, čáry, zámek u čísla, katalog kreslení 4.5). */
function permDimView(s: Session, placed: DimensionPlacement): PermDimView {
  const v = s.viewport;
  const { dim: d, layout: lay, text } = placed;
  const pts = lay.line.map((p) => v.toScreen(p));
  const segs: [Vec2, Vec2][] = [];
  for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i] as Vec2, pts[i + 1] as Vec2]);
  for (const [a, b] of lay.extensions) segs.push([v.toScreen(a), v.toScreen(b)]);
  const textPx = Math.max(9, placed.textHeight * s.view.scale * v.s);
  const at = v.toScreen(lay.textAt);
  const dir = { x: Math.cos(-lay.textAngle), y: Math.sin(-lay.textAngle) };
  const st = screenText(
    { x: at.x - dir.x, y: at.y - dir.y },
    { x: at.x + dir.x, y: at.y + dir.y },
    text,
    textPx,
    0,
  );
  const lock = { x: at.x + st.dir.x * (st.width / 2 + 12), y: at.y + st.dir.y * (st.width / 2 + 12) };
  return { id: d.id, dim: d, segs, textRect: st.rect, lock, locked: d.locked };
}

/**
 * Trvalé kóty pohledu v px. Rozložení v mm je z jádra jednou pro model a pohled (revize 54-2), zde se jen
 * převádí na obrazovku; `only` omezí převod na vyjmenované kóty (zámek u vybrané kóty při vykreslení).
 */
export function permDimViews(s: Session, hidden: readonly Id[] = [], only?: ReadonlySet<Id>): PermDimView[] {
  return viewDimensionLayouts(s.model, s.view)
    .filter((p) => !hidden.includes(p.dim.id) && (!only || only.has(p.dim.id)))
    .map((p) => permDimView(s, p));
}

/**
 * Kolečko zakřivení (Z5) 16 px za středem protilehlého líce a dvojitá šipka překlopení 18 px před
 * referenčním lícem (36 px vedle středu) – obě mimo stěnu, nepřekryjí klik do stěny ani tažení líce.
 */
function sideGrips(s: Session, w: Wall): GripView[] {
  const g = wallGeometry(s.model, w);
  const ref = s.viewport.toScreen(pointAt(g.faces.ref, 0.5));
  const opp = s.viewport.toScreen(pointAt(g.faces.opp, 0.5));
  // Směr kolmo ke stěně (od ref k opp) na obrazovce; ne spojnice středů líců – ty po napojení
  // nemusí být proti sobě (oprava 2026-11-26).
  const o = wallOutward(g);
  const ahead = s.viewport.toScreen(add(pointAt(g.faces.ref, 0.5), mul(o, -1000)));
  const d = Math.hypot(ahead.x - ref.x, ahead.y - ref.y) || 1;
  const u = { x: (ahead.x - ref.x) / d, y: (ahead.y - ref.y) / d };
  return [
    { wallId: w.id, end: 'mid', at: { x: opp.x + u.x * 16, y: opp.y + u.y * 16 } },
    // Šipka 36 px vedle středu, aby se nepotkala s dočasnou kótou uprostřed stěny.
    {
      wallId: w.id,
      end: 'flip',
      at: { x: ref.x - u.x * 18 + u.y * 36, y: ref.y - u.y * 18 - u.x * 36 },
      dir: u,
    },
  ];
}

/** Uzly (koncové čtverečky) a kolečko zakřivení jediné vybrané stěny. */
export function gripViews(s: Session): GripView[] {
  const id = s.selection.single;
  const w = findWall(s.model, id);
  // Stěna vikýře má úchyty celého vikýře (slabGripViews).
  // Stěna z obrysu nemá konce ani zakřivení (STAV-steny-tvar); upravuje se obrysem.
  if (!w || s.tool.id !== 'select' || dormerOf(s.model, w.id) || w.outline) return [];
  // Stěna, kterou nejde spočítat (revize 34-1: chybí typ), úchyty nemá – jde jen smazat.
  if (wallDrawProblem(s.model, w) !== null) return [];
  const ends = (['start', 'end'] as const).map((end) => ({
    wallId: w.id,
    end,
    at: s.viewport.toScreen(w.path[end]),
  }));
  return [...ends, ...sideGrips(s, w), ...taperGrips(s, w)];
}

/** Uzly obrysu jediné vybrané desky, otvoru v desce nebo střechy (ref. čára). */
export function slabGripViews(s: Session): SlabGripView[] {
  if (s.tool.id !== 'select') return [];
  const dormer = selectedDormerGrips(s) ?? roomLeaderGrips(s);
  if (dormer.length) return dormer;
  const outline = wallOutlineGrips(s);
  if (outline.length) return outline;
  const sl = findSlab(s.model, s.selection.singleSlab);
  const hid = s.selection.singleSlabOpening;
  const hole = hid ? s.model.slabOpenings[hid] : undefined;
  const roof = findRoof(s.model, s.selection.singleRoof);
  const target = sl
    ? { kind: 'slab' as const, it: sl }
    : hole
      ? { kind: 'hole' as const, it: hole }
      : roof
        ? { kind: 'roof' as const, it: roof }
        : null;
  if (s.selection.singleFooting) return footingGripViews(s, s.selection.singleFooting);
  const beam = findBeam(s.model, s.selection.singleBeam);
  if (beam)
    return [beam.start, beam.end].map((q, index) => ({
      kind: 'beam' as const,
      id: beam.id,
      index,
      end: 'vertex' as const,
      at: s.viewport.toScreen(q),
    }));
  const rail = railingGripViews(s) ?? sharedEndGripViews(s) ?? cabinetGripViews(s) ?? ceilingGripViews(s);
  if (rail) return rail;
  const stair = s.selection.singleStair;
  // Schodiště: úchopy = body zadané čáry (S2) nebo hranice zón (K1b), za nimi sloupky pod podestou (S5a).
  if (stair)
    return stairGripPoints(s.model, stair).map((q, index) => ({
      kind: 'stair' as const,
      id: stair,
      index,
      end: 'vertex' as const,
      at: s.viewport.toScreen(q),
    }));
  if (!target) return [];
  const o = target.it.outline;
  const vertices = o.map((p, index) => ({
    kind: target.kind,
    id: target.it.id,
    index,
    end: 'vertex' as const,
    at: s.viewport.toScreen(p),
  }));
  if (target.kind !== 'roof') return vertices;
  const mids = o.map((p, index) => {
    const q = o[(index + 1) % o.length] as Vec2;
    return {
      kind: target.kind,
      id: target.it.id,
      index,
      end: 'mid' as const,
      at: s.viewport.toScreen(mid(p, q)),
    };
  });
  return [...vertices, ...mids];
}

/** Co je pod kurzorem (v pořadí: kolečko, zámek, trojúhelník, uzel, čísla, čáry); `temp` false = bez dočasných kót. */
export function hitAt(s: Session, p: Vec2, hidden: readonly Id[] = [], temp = true): Hit | null {
  const temps = temp ? tempDimViews(s) : [];
  const perms = s.tool.id === 'select' ? permDimViews(s, hidden) : [];
  for (const t of temps) if (t.pin && near(p, t.pin, 9)) return { kind: 'pin', temp: t };
  for (const d of perms)
    if (s.selection.dims.includes(d.id) && near(p, d.lock, 9)) return { kind: 'lock', dim: d };
  for (const t of temps) if (t.lenEnd && near(p, t.lenEnd, 8)) return { kind: 'len-end', temp: t };
  for (const g of gripViews(s)) if (near(p, g.at, 9)) return { kind: 'grip', grip: g };
  for (const g of windowFlipGrips(s)) if (near(p, g.at, 9)) return { kind: 'window-flip', grip: g };
  for (const g of slabGripViews(s)) if (near(p, g.at, 9)) return { kind: 'slab-vertex', grip: g };
  // Číslo krátké kóty sahá až na značku prvku: stisk přímo na jejím středu bere prvek.
  for (const t of temps)
    if (inRect(p, t.textRect) && !(t.center && near(p, t.center, 6))) return { kind: 'temp-text', temp: t };
  for (const d of perms) if (inRect(p, d.textRect)) return { kind: 'dim-text', dim: d };
  for (const t of temps)
    if (segDist(p, t.a, t.b) <= 5 && !t.body?.some((r) => inRect(p, r)))
      return { kind: 'temp-line', temp: t };
  for (const d of perms)
    if (d.segs.some(([a, b]) => segDist(p, a, b) <= 5)) return { kind: 'dim-line', dim: d };
  return null;
}
