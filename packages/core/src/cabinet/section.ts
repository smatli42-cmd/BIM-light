// Skříň v řezu a pohledu (návrh nábytku N2 – pohled na čelo a svislý řez, vzor kap. 3a): každý dílec je
// konvexní těleso (solids.ts, i se šikminou a zaklopením); rovinou řezu proříznutý dílec = řezaný kus se
// šrafou materiálu (každý dílec zvlášť, spáry mezi deskami zůstanou vidět), za rovinou pohledové plochy.
// Značky (otevírání, skryté dílce, kolíky) jsou v section-marks.ts.
import { isRollerId, isTrackId } from './sliding-tracks.ts';
import type { Model } from '../model/types.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';

import type { Projected } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { detailOf, subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { allCabinets, cabinetFacts } from './draw-view.ts';
import { isClipId, isLegId } from './leg-solids.ts';
import { joinedProjection, partBodyKey, solidsCut, solidsProjection } from './custom-part-section.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { isOwnBox } from './upholstery-measure.ts';
import { upholsteryIds } from './upholstery-section.ts';
import { partItem, shapesShown, simplified, type CabinetPartItem } from './section-shapes.ts';
import type { CabinetSolid } from './solids.ts';
import { drawnSolids } from './drawn-solids.ts';
import { shownPart } from '../piece-drawing/scope.ts';
import { frontStyleOf, isBuiltFront } from './front-style.ts';
import { isShapedBoard } from './board-outline.ts';
import { isProfilePartId } from './profile-part.ts';
import { isPathPartId } from './slat-clad.ts';
import type { Cabinet } from './types.ts';
import { trimmedSolids } from '../item/mesh-place.ts';

/** Skříně, které řez / pohled ukáže, s grafikou. */
export function sectionCabinets(model: Model, s: Section): { c: Cabinet; g: ElementGraphics }[] {
  if (!subjectState(model.display, s, { kind: 'cabinet', category: 'furniture' }).visible) return [];
  return allCabinets(model).flatMap((c) => {
    if (c.variant.kind !== 'main' || !viewShows(model, s, c.id)) return [];
    const g = resolveGraphics(model.display, s, cabinetFacts(c, model));
    // Výkres části kusu: jen vybrané dílce.
    return g.effect.visible ? [{ c: shownPart(model, s, c), g }] : [];
  });
}

/**
 * Konvexní kusy po dílcích: dílec s výřezem (víc kusů) se kreslí jedním obrysem s otvorem, bez švů; ostatní
 * kusy (šikmina, vlysy a sklo dvířek) zůstávají zvlášť jako dřív.
 */
export function perBoard(
  model: Model,
  c: Cabinet,
  s: Section,
  f: SectionFrame,
  g?: ElementGraphics,
  shapes = shapesShown(g),
): CabinetSolid[][] {
  // Pojezdy posuvných dveří podle podrobnosti (položka „Pojezdy posuvných dveří“; 3D je kreslí vždy).
  const tracks = !g || !!g.item('cabinet.viewTrack');
  const rollers = !g || !!g.item('cabinet.viewRoller');
  const holed = new Set(
    c.boards
      .filter((b) => (b.cutouts?.length || isShapedBoard(b)) && !isBuiltFront(frontStyleOf(model, c, b)))
      .map((b) => b.id),
  );
  const by = new Map<string, CabinetSolid[]>();
  const all = trimmedSolids(drawnSolids(model, c, f), detailOf(model.display, s));
  for (const x of shapes ? all : all.flatMap(simplified)) {
    if (!tracks && isTrackId(x.boardId)) continue;
    if (!rollers && isRollerId(x.boardId)) continue;
    // Nožky a klipy podle podrobnosti (navrh-nozky 3.3).
    if (g && isLegId(x.boardId) && !g.item('cabinet.viewLegs')) continue;
    if (g && isClipId(x.boardId) && !g.item('cabinet.viewClips')) continue;
    // Grafika na desce podle podrobnosti (atyp A6).
    const y = g && x.decals && !g.item('cabinet.viewGraphics') ? { ...x, decals: [] } : x;
    // Profilový dílec (A3b), ohýbaná deska a lamely (A3d): tětivy jednoho kusu jedním obrysem.
    const grouped = isProfilePartId(x.boardId) || isPathPartId(x.boardId);
    const own = x.part ? partBodyKey(x.key) : (x.whole ?? x.key);
    const k = holed.has(x.boardId) || grouped ? x.boardId : own;
    by.set(k, [...(by.get(k) ?? []), y]);
  }
  return [...by.values()];
}

/** Řezané kusy dílců (jen řez; každý dílec zvlášť, kusy jednoho dílce sjednocené). */
export function cabinetSectionCut(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  s: Section,
  g?: ElementGraphics,
): CutPiece[] {
  const groups = perBoard(model, c, s, f, g);
  if (!g || g.item('cabinet.viewUpholstery')) return groups.flatMap((g) => solidsCut(c.id, g, f, s.range));
  // Hrubá podrobnost: čalounění jednou plochou bez vrstev (STAV-calouneni 5).
  const soft = upholsteryIds(cabinetCustomParts(model, c));
  const fields = [...soft].map((id) => groups.flat().filter((x) => x.boardId === id));
  const rest = groups.filter((g) => !soft.has(g[0]?.boardId ?? ''));
  return [...rest, ...fields].flatMap((g) => solidsCut(c.id, g, f, s.range));
}

/** Pohledová plocha dílce a položka kresby, jejíž čárou se kreslí (chybí = pero pohledu skříně). */
export type CabinetProjected = Projected & { readonly edge?: CabinetPartItem };

/** Pohledové plochy dílců; kusy jednoho dílce (otvor, výřez) sjednocené do jedné plochy s dírou. */
export function cabinetSectionProjection(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  s: Section,
  g?: ElementGraphics,
): CabinetProjected[] {
  const groups = perBoard(model, c, s, f, g).filter((g) => !g[0]?.inside);
  const drawn = (xs: readonly CabinetSolid[], soft: ReadonlySet<string>): CabinetProjected[] => {
    const item = partItem(xs[0], soft);
    const edge = item && g?.item(item) ? { edge: item } : {};
    return solidsProjection(c.id, xs, f, s.range).map((p) => ({ ...p, ...edge }));
  };
  if (!g || g.item('cabinet.viewUpholstery')) {
    const soft = upholsteryIds(cabinetCustomParts(model, c));
    return groups.flatMap((g) => drawn(g, soft));
  }
  // Hrubá podrobnost: jen obrys pole, bez švů a knoflíků (STAV-calouneni 5); vlastní tvar ze všech dílů.
  const fields = cabinetCustomParts(model, c).filter((p) => p.mount === 'upholstery');
  const soft = upholsteryIds(fields);
  const rest = groups.filter((g) => !soft.has(g[0]?.boardId ?? '')).flatMap((g) => drawn(g, new Set()));
  const outlines = fields.flatMap((p) => {
    const own = groups.filter((g) => g[0]?.boardId === p.id);
    const parts = p.shape.boxes.some(isOwnBox) ? own : own.slice(0, 1);
    return joinedProjection(
      parts.flatMap((g) => solidsProjection(c.id, g, f, s.range)),
      f,
    );
  });
  return [...rest, ...outlines];
}
