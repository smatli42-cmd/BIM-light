// Ostění jednoho otvoru (O1): vrstvy stěny v místě otvoru, jejich dosah do ostění a zalomené kousky (stack.ts)
// a tvar otvoru zmenšený o vrstvy (window/cut.ts, `profileOf` s posunem). Společný vstup pro půdorys (plan.ts),
// řez a pohled (section.ts), 3D a IFC (solid.ts) i výkaz (area.ts). Počítá se z modelu, nic se neukládá.
import { frameLayers, type FrameLayer } from '../junction/frame.ts';
import type { Model } from '../model/types.ts';
import { openingLevels, openingSpan, sillAboveStorey } from '../opening/geometry.ts';
import {
  DEFAULT_INSULATION_OVERLAP,
  insulationOverlaps,
  insulationReveals,
  revealWrapSetting,
} from '../opening/insulation-overlap.ts';
import type { Opening } from '../opening/types.ts';
import { sameData } from '../solids-3d/same-data.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import { isShaped, profileOf, type Profile } from '../window/cut.ts';
import { fillPlace, type FillPlace } from '../window/place.ts';
import { STRAIGHT, type WindowType } from '../window/types.ts';
import { shadingBox, type ShadingBox } from '../window/shading/box.ts';
import { filledByWall } from './filled.ts';
import { hiddenReveal } from './hidden.ts';
import { revealStack, type Inset, type RevealKind, type RevealSide, type RevealStack } from './stack.ts';

/** Zalomený kousek vrstvy v souřadnicích otvoru: hloubky v0 < v1 od vnějšího líce. */
export interface RevealPart {
  readonly layer: number;
  readonly kind: RevealKind;
  readonly side: 'exterior' | 'interior';
  readonly from: Inset;
  readonly to: Inset;
  readonly v0: number;
  readonly v1: number;
}

export interface OpeningReveal {
  /** Poloha ve stěně; prázdný otvor má zástupný typ bez rámu. */
  readonly place: FillPlace;
  /** Tvar okna nebo ostění jiné než obdélník s rovným ostěním. */
  readonly shaped: boolean;
  readonly layers: readonly FrameLayer[];
  readonly stack: RevealStack;
  readonly parts: readonly RevealPart[];
  /** Hloubky vrstvy `i` od vnějšího líce [blíž, dál]. */
  readonly range: (i: number) => readonly [number, number];
  /** Líce stěny v hloubce od vnějšího líce okna; v jiném výškovém pásu, než kde je okno osazené, ne 0 a tloušťka. */
  readonly faces: readonly [number, number];
  /** Tvar otvoru zmenšený o vrstvy v ostění. */
  readonly profile: (inset: Inset) => Profile;
  /** Kastlík venkovního stínění; null = okno bez stínění. */
  readonly shading: ShadingBox | null;
}

const ALL_KINDS: ReadonlySet<RevealKind> = new Set(['insulation', 'finish']);

/** Zástupný typ prázdného otvoru: obdélník s rovným ostěním bez rámu. */
const VOID_TYPE = {
  kind: 'window',
  shape: { kind: 'rect' },
  frame: { width: 0, depth: 0, color: '', materialName: '', sash: 0 },
  reveals: { exterior: STRAIGHT, interior: STRAIGHT },
} as unknown as WindowType;

function voidPlace(model: Model, o: Opening, wall: Wall): FillPlace {
  const { s0, s1 } = openingSpan(o);
  const { ref, opp } = wallSection(model, wall, undefined, fracAt(wall, (s0 + s1) / 2)).faces;
  const [vExt, open] = [opp, ref];
  const inward = open >= vExt ? 1 : -1;
  const thickness = Math.abs(open - vExt);
  const { bottom, top } = openingLevels(model, o, wall);
  return {
    opening: o,
    fill: { typeId: '', openSide: 'ref', mirror: false },
    type: VOID_TYPE,
    wall,
    width: o.width,
    height: top - bottom,
    bottom,
    aboveFloor: sillAboveStorey(model, o, wall),
    thickness,
    vExt,
    inward,
    overExt: 0,
    overInt: 0,
    frameDepth: thickness / 2,
    s0,
    s1,
    xAlongS: inward < 0,
  };
}

/** Offsety líců rámu okna v otvoru (seřazené). */
function frameFaces(p: FillPlace): [number, number] {
  const a = p.vExt + p.inward * p.frameDepth;
  const b = p.vExt + p.inward * (p.frameDepth + p.type.frame.depth);
  return [Math.min(a, b), Math.max(a, b)];
}

/** Co se na jedné straně okna zalamuje; `board` = na spodní hraně leží parapetní deska nebo plech. */
function sideOf(model: Model, p: FillPlace, side: 'exterior' | 'interior'): RevealSide {
  const o = p.opening;
  const board = o.fill
    ? p.type.kind === 'door' || p.type.sills[side === 'exterior' ? 'outer' : 'inner'].on
    : false;
  const [over, own] = [insulationOverlaps(model, o), insulationReveals(model, o)];
  const plain = DEFAULT_INSULATION_OVERLAP;
  return {
    on: revealWrapSetting(model, o, side) === 'wall',
    // Prázdný otvor nemá vnější stranu okna: zateplení se zalomí jen s příznakem vrstvy, výchozí tloušťkou.
    exterior: !!o.fill && side === 'exterior',
    overlap: o.fill && side === 'exterior' ? over : { side: 0, top: 0 },
    insulation: o.fill
      ? { side: Math.max(own.side, over.side), top: Math.max(own.top, over.top) }
      : { side: plain, top: plain },
    bottom: p.aboveFloor > 0 && !board,
    // Nad přerušenou stěnou (nadezdívka pod čelem vikýře) není nadpraží, na kterém by omítka držela.
    flatTop: !o.fill && p.bottom + p.height > wallHeight(model, p.wall).top - 1,
  };
}

const known = new WeakMap<Model, WeakMap<Opening, { wall: Wall; reveal: OpeningReveal | null }>>();

/** Ostění průchozího otvoru `o` ve stěně `wall`; nika = null. Výsledek se pamatuje podle modelu. */
export function openingReveal(model: Model, o: Opening, wall: Wall): OpeningReveal | null {
  let own = known.get(model);
  if (!own) known.set(model, (own = new WeakMap()));
  const hit = own.get(o);
  if (hit?.wall === wall) return hit.reveal;
  const reveal = kept(o, build(model, o, wall));
  own.set(o, { wall, reveal });
  return reveal;
}

const last = new WeakMap<Opening, OpeningReveal>();

/**
 * Ostění otvoru z předchozího modelu, když se jeho data neliší (posun jiné stěny): tvar i funkce počítají jen z nich,
 * takže řez světlosti spočítaný pro původní objekt platí dál (section.ts).
 */
function kept(o: Opening, next: OpeningReveal | null): OpeningReveal | null {
  if (!next) return null;
  const old = last.get(o);
  const data = (r: OpeningReveal) => [r.place, r.layers, r.stack, r.shading];
  if (old && sameData(data(old), data(next))) return old;
  last.set(o, next);
  return next;
}

function build(model: Model, o: Opening, wall: Wall): OpeningReveal | null {
  if (o.kind !== 'through') return null;
  const place = fillPlace(model, o) ?? voidPlace(model, o, wall);
  // Styl pohledu smí omítku nebo zateplení v ostění skrýt (style.ts): vrstva pak končí na hraně otvoru.
  // V otvoru vyplněném jinou stěnou (čelo vikýře) ostění není (filled.ts).
  const hide = filledByWall(model, o, wall) ? ALL_KINDS : hiddenReveal(o);
  const layers = frameLayers(model, wall, fracAt(wall, (place.s0 + place.s1) / 2)).map((l) =>
    hide.has(l.insulation ? 'insulation' : 'finish') ? { ...l, reveal: 'stop' as const } : l,
  );
  const [ext, int] = [sideOf(model, place, 'exterior'), sideOf(model, place, 'interior')];
  const outsideLow = place.inward > 0;
  const stackWith = (flatTop: boolean) => {
    const out = flatTop ? { ...ext, flatTop } : ext;
    return revealStack({
      layers,
      half: place.width / 2,
      frame: o.fill ? frameFaces(place) : undefined,
      wrap: model.wallTypes[wall.typeId]?.wrapOpenings,
      low: outsideLow ? out : int,
      high: outsideLow ? int : out,
    });
  };
  const depthOf = (lo: number, hi: number): [number, number] => {
    const [a, b] = [(lo - place.vExt) * place.inward, (hi - place.vExt) * place.inward];
    return a <= b ? [a, b] : [b, a];
  };
  const range = (i: number) => depthOf(layers[i]?.lo ?? 0, layers[i]?.hi ?? 0);
  const ends = layers.flatMap((_, i) => range(i));
  const profile = profilesOf(place);
  const shading = shadingBox({ model, place, layers, range, stack: stackWith, profile });
  const stack = shading?.cuts ? loweredCover(stackWith(true), shading, range) : stackWith(false);
  return {
    place,
    shaped: isShaped(place),
    layers,
    stack,
    parts: stack.wraps.map(({ lo, hi, low, ...w }) => {
      const [v0, v1] = depthOf(lo, hi);
      return { ...w, side: low === outsideLow ? 'exterior' : 'interior', v0, v1 };
    }),
    range,
    faces: ends.length ? [Math.min(...ends), Math.max(...ends)] : [0, place.thickness],
    profile,
    shading,
  };
}

/** Tvary otvoru zmenšené o vrstvy; stejný odstup se počítá jednou. */
function profilesOf(place: FillPlace): (inset: Inset) => Profile {
  const profiles = new Map<string, Profile>();
  return (inset) => {
    const key = `${inset.side}|${inset.top}|${inset.bottom}`;
    let pr = profiles.get(key);
    if (!pr) profiles.set(key, (pr = profileOf(place, inset)));
    return pr;
  };
}

/** Obklad nebo omítka před kastlíkem stažené níž než kastlík (nastavení stínění). */
function loweredCover(s: RevealStack, b: ShadingBox, range: OpeningReveal['range']): RevealStack {
  const drop = b.values.coverDrop;
  if (drop <= 0) return s;
  const before = (i: number) => range(i)[1] <= b.depth[0] + 1e-6;
  return { ...s, own: s.own.map((o, i) => (before(i) ? { ...o, top: o.top + drop } : o)) };
}
