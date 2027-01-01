// Kontrola tvaru obloukové stěny (Z5): vnitřní líc musí mít kladný poloměr (poloměr osy větší než
// tloušťka na vnitřní straně) a oblouk nejvýš 350° (kruh se skládá aspoň ze dvou stěn). Editor změnu,
// která by to porušila, odmítne s vysvětlením.
import { selfCrossAt } from '../profile/contour.ts';
import { arcData, dist, pathLength, type Path } from '../geometry/index.ts';
import { signedArea } from '../junction/half-plane.ts';
import { outlinePolygon } from './outline.ts';
import type { Model } from '../model/types.ts';
import { allWalls, wallSection } from './queries.ts';
import type { Wall } from './types.ts';

/** Nejmenší poloměr líce (mm). */
const MIN_RADIUS = 10;
const MAX_SWEEP = (350 * Math.PI) / 180;

/** Nejdelší oblouk stěny (1 km): delší se rozpadne na tolik bodů, že kreslení spojů zastaví program. */
const MAX_ARC = 1_000_000;

/** Oblouk skoro přes celou kružnici nebo přes kilometr (rozpad na body by ho neunesl); stejná mez i pro základový pas. */
export function arcProblem(p: Path, what: 'stěny' | 'pasu' = 'stěny'): string | null {
  if (p.kind !== 'arc' || Math.abs(p.bulge) <= 1e-9) return null;
  if (Math.abs(arcData(p).sweep) > MAX_SWEEP)
    return `Oblouk ${what} smí mít nejvýš 350° (kruh nakreslete ze dvou ${what === 'pasu' ? 'pasů' : 'stěn'})`;
  return pathLength(p) > MAX_ARC ? `Oblouk ${what} smí být dlouhý nejvýš 1 km` : null;
}

/** Proč tvar stěny nejde, nebo null. */
export function wallShapeProblem(model: Model, w: Wall): string | null {
  if (w.outline) return outlineProblem(model, w);
  const p = w.path;
  if (w.taper && (w.taper.start <= 0 || w.taper.end <= 0))
    return 'Proměnná vrstva lichoběžníkové stěny musí mít kladnou tloušťku';
  if (p.kind !== 'arc' || Math.abs(p.bulge) < 1e-9) return null;
  // Archicad: lichoběžníková stěna je vždy přímá (STAV-steny-tvar, Rozhodl Code).
  if (w.taper)
    return 'Lichoběžníková stěna může být jen přímá (nejdřív ji vyrovnejte, nebo zrušte lichoběžník)';
  const a = arcData(p);
  const arc = arcProblem(p);
  if (arc) return arc;
  const s = wallSection(model, w);
  const offsets = s.layers.flatMap((l) => [l.from, l.to]);
  const sign = a.sweep > 0 ? 1 : -1;
  const inner = Math.min(...offsets.map((o) => a.radius - sign * o));
  if (inner < MIN_RADIUS)
    return `Poloměr oblouku (${Math.round(a.radius)} mm) je na vnitřní straně menší než tloušťka stěny`;
  return null;
}

/**
 * Stěna z obrysu (STAV-steny-tvar): jen typ s jednou vrstvou v každém pásu, bez lichoběžníku, obrys s plochou.
 * Rozhodl Code: jeden materiál jako mnohoúhelníková stěna v Archicadu.
 */
function outlineProblem(model: Model, w: Wall): string | null {
  const type = model.wallTypes[w.typeId];
  if (type && type.bands.some((b) => b.layers.length !== 1))
    return 'Stěna z obrysu má jen jeden materiál – zvolte typ s jednou vrstvou (např. ŽB stěna 200, Zdivo 300)';
  if (w.taper) return 'Stěna z obrysu nemůže být lichoběžníková';
  if (Math.abs(signedArea(outlinePolygon(w))) < 100) return 'Obrys stěny nemá plochu';
  if (selfCrossAt(outlinePolygon(w))) return 'Obrys stěny se sám protíná';
  return null;
}

/** Úprava referenční čáry stěny z obrysu bez změny obrysu (konce, zakřivení, strana, ref. čára). */
function outlineEdit(old: Wall | undefined, w: Wall): string | null {
  if (!old?.outline || !w.outline || old.outline !== w.outline) return null;
  const same =
    Math.abs(pathLength(old.path) - pathLength(w.path)) < 0.01 &&
    old.path.kind === w.path.kind &&
    (old.path.kind !== 'arc' || (w.path.kind === 'arc' && old.path.bulge === w.path.bulge)) &&
    old.referenceLine === w.referenceLine;
  const flipped =
    old.side !== w.side && dist(old.path.start, w.path.start) < 1e-6 && dist(old.path.end, w.path.end) < 1e-6;
  return same && !flipped
    ? null
    : 'Stěnu z obrysu upravte obrysem (posun, otočení a zrcadlení jdou; konce ne)';
}

/** Stěny, které po změně mají nepovolený tvar (jen změněné stěny). */
export function wallShapeViolation(before: Model, after: Model): string | null {
  for (const w of allWalls(after)) {
    if (before.elements[w.id] === w && before.wallTypes === after.wallTypes) continue;
    const old = before.elements[w.id];
    const msg = outlineEdit(old?.category === 'wall' ? old : undefined, w) ?? wallShapeProblem(after, w);
    if (msg) return `Změna se neprovedla: ${msg.charAt(0).toLowerCase()}${msg.slice(1)}.`;
  }
  return null;
}
