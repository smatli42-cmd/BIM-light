// Půdorysná geometrie stěny počítaná z modelu (základ 4): líce, obrys a obrys každé vrstvy po napojení
// (plán stěn Z2, složka junction/). Nic z toho se neukládá; vždy se přepočítá z referenční čáry, typu,
// napojení a priorit materiálů.
import { offsetPath, type Path, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Absence } from '../junction/absence.ts';
import { signedArea } from '../junction/half-plane.ts';
import { trimPath } from '../junction/trim.ts';
import type { EndJoin, LayerEnd } from '../junction/types.ts';
import { wallJunction, type WallJunction } from '../junction/wall.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { CrossSection, LayerSpan } from './layers.ts';
import { modelAtCut } from './band-model.ts';
import { absentAtCut } from './plan-absent.ts';
import { builtModel } from './built-model.ts';
import { allWalls, wallSection } from './queries.ts';
import { slantedLine } from './taper.ts';
import type { Wall, WallFace } from './types.ts';

export type { EndJoin } from '../junction/types.ts';

export interface LayerGeometry {
  readonly span: LayerSpan;
  /** Lichoběžníková stěna: hranice vrstvy na konci referenční čáry (na začátku je `span`). */
  readonly endSpan?: LayerSpan;
  /** Obrys vrstvy po napojení (obvykle jeden mnohoúhelník; hostitel v T / kříži jich může mít víc). */
  readonly polygons: readonly (readonly Vec2[])[];
}

export interface WallGeometry {
  readonly wallId: Id;
  readonly section: CrossSection;
  /** Referenční čára stěny (osa pro šrafy přes šířku vrstvy). */
  readonly path: Path;
  /** Druh napojení na každém konci. */
  readonly cuts: Readonly<Record<PathEnd, { readonly join: EndJoin }>>;
  /** Líce a osa oříznuté podle napojení vrstev. */
  readonly faces: Readonly<Record<WallFace, Path>>;
  readonly layers: readonly LayerGeometry[];
  /** Obrys stěny (největší smyčka sjednocení vrstev, oblouky rozložené na body). */
  readonly outline: readonly Vec2[];
  /** Všechny smyčky obrysu (stěna rozdělená křížem jich může mít víc). */
  readonly outlines: readonly (readonly Vec2[])[];
}

/** Rovina řezu pod vším: stěna v celé délce, otvory ji nepřeruší. */
export const NO_OPENINGS = Number.NEGATIVE_INFINITY;

/** Index vrstvy, ve které leží offset (líc: krajní vrstva). */
function layerAt(section: CrossSection, o: number): number {
  const i = section.layers.findIndex(
    (l) => o >= Math.min(l.from, l.to) - 1e-9 && o <= Math.max(l.from, l.to) + 1e-9,
  );
  return Math.max(0, i);
}

/**
 * Geometrie stěn posledních modelů: model a stěna jsou neměnné, takže totéž zadání = týž výsledek. Řez,
 * místnosti i povrchy se na tutéž stěnu ptají mnohokrát (fronta 01-7, 31-1). Drží se jen několik modelů, ne
 * celá historie Zpět; uvnitř modelu podle objektu stěny (zkušební stěna mimo model má vlastní položku).
 */
const built = modelMemo(
  () => '',
  () => new WeakMap<Wall, Map<number | string | undefined, WallGeometry>>(),
);

/**
 * Geometrie stěny; `cutPlane` = rovina řezu pohledu nad podlažím (otvory v ní stěnu přeruší, Z4);
 * `absent` = napojené stěny, které ve zkoumané výšce nejsou (geometry-bands.ts).
 */
export function wallGeometry(given: Model, wall: Wall, cutPlane?: number, absent?: Absence): WallGeometry {
  // Kóta nebo nábytek tvar stěny nemění: platí výsledek předchozího modelu (built-model.ts, fronta 11-2).
  const input = builtModel(given);
  // Bez některých sousedů (`absent`): nižší napojená stěna v půdorysu, výškové pásy řezu.
  const key = absent?.ids.size ? `${cutPlane ?? ''}|${absent.key}` : cutPlane;
  const ofModel = built(input);
  let ofWall = ofModel.get(wall);
  if (!ofWall) ofModel.set(wall, (ofWall = new Map()));
  const hit = ofWall.get(key);
  if (hit) return hit;
  const g = buildGeometry(input, wall, cutPlane, absent);
  ofWall.set(key, g);
  return g;
}

function buildGeometry(input: Model, wall: Wall, cutPlane?: number, absent?: Absence): WallGeometry {
  countWork('wallBuild');
  // Napojená stěna, kterou nejde spočítat (revize 67-1), z napojení vypadne – jinak by shodila i tuto stěnu.
  const model = usableModel(input);
  return shaped(model, wall, wallJunction(model, wall, cutPlane, absent));
}

/**
 * Líce a vrstvy z napojení. Napojení, které se nezměnilo, je týž objekt (junction/wall.ts: stejná stěna, typ, pás
 * i sousedé), geometrie z něj proto platí i v dalších modelech.
 */
const shapes = new WeakMap<WallJunction, WallGeometry>();

function shaped(model: Model, wall: Wall, j: WallJunction): WallGeometry {
  const hit = shapes.get(j);
  if (hit) return hit;
  const g = shapeOf(model, wall, j);
  shapes.set(j, g);
  return g;
}

function shapeOf(model: Model, wall: Wall, j: WallJunction): WallGeometry {
  const section = wallSection(model, wall);
  const end = wall.taper && wall.path.kind === 'line' ? wallSection(model, wall, undefined, 1) : undefined;
  const empty: LayerEnd = { variants: [[]], extend: 0, extras: [] };
  // Lichoběžníková stěna: líc je šikmá úsečka mezi offsety na začátku a na konci (STAV-steny-tvar).
  const line = (o: number, pick: (s: CrossSection) => number) =>
    end ? slantedLine(wall.path, o, pick(end)) : offsetPath(wall.path, o);
  const face = (o: number, i: number, pick: (s: CrossSection) => number) =>
    trimPath(line(o, pick), {
      start: j.ends.start.layers[i] ?? empty,
      end: j.ends.end.layers[i] ?? empty,
    });
  const last = section.layers.length - 1;
  const faces = {
    ref: face(section.faces.ref, 0, (s) => s.faces.ref),
    opp: face(section.faces.opp, last, (s) => s.faces.opp),
    axis: face(section.faces.axis, layerAt(section, section.faces.axis), (s) => s.faces.axis),
  };
  const outlines = j.outlines;
  const outline = [...outlines].sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)))[0] ?? [];
  return {
    wallId: wall.id,
    path: wall.path,
    section,
    cuts: { start: { join: j.joins.start }, end: { join: j.joins.end } },
    faces,
    layers: section.layers.map((span, i) => {
      const endSpan = end?.layers[i];
      return { span, polygons: j.layers[i] ?? [], ...(endSpan ? { endSpan } : {}) };
    }),
    outline,
    outlines,
  };
}

const wallSets = modelMemo(
  (storeyId?: Id, cutPlane?: number) => `${storeyId ?? ''}|${cutPlane ?? ''}`,
  (model, storeyId?: Id, cutPlane?: number): ReadonlyMap<Id, WallGeometry> => {
    countWork('wallGeometry');
    const out = new Map<Id, WallGeometry>();
    // Stěna, kterou nejde spočítat (chybí typ, nečíslo – revize 10-3, 34-1), geometrii nemá a z napojení
    // ostatních vypadne; jinak by jediná vadná stěna shodila přichytávání a výběr na celém podlaží.
    // Stěna s více výškovými pásy: půdorys bere pás v rovině řezu (band-model.ts); napojené stěny, které v ní
    // nejsou, řezanou stěnu nevyříznou (plan-absent.ts).
    const usable = modelAtCut(usableModel(model), cutPlane);
    for (const w of allWalls(usable)) {
      if (storeyId === undefined || w.storeyId === storeyId)
        out.set(w.id, wallGeometry(usable, w, cutPlane, absentAtCut(usable, w, cutPlane)));
    }
    return out;
  },
);

/**
 * Geometrie všech stěn modelu (případně jen jednoho podlaží). Počítá se jednou pro model, podlaží a rovinu
 * řezu (revize 52-3): hledání pod kurzorem a zvýraznění ji při pohybu myši jen čtou.
 */
export function allWallGeometry(
  model: Model,
  storeyId?: Id,
  cutPlane?: number,
): ReadonlyMap<Id, WallGeometry> {
  return wallSets(model, storeyId, cutPlane);
}
