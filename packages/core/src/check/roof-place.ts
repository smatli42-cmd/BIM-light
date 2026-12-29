// Kontrola modelu: střešní okno přes hranu roviny a vikýř, který se do střechy nevejde (zkušební stavby 2026-12-29,
// nález 3-4). Po změně sklonu nebo obrysu střechy okno drží výšku spodní hrany a může přejet hřeben; vikýř se
// nepřepočítá a zůstane ve starém tvaru. Kontrola to najde kdykoli, navázaný přepočet to řekne hned (roofPlaceNotes).
import { dormerPart } from '../dormer/generate.ts';
import { dormerGeometry } from '../dormer/geometry.ts';
import type { Dormer } from '../dormer/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { findRoof } from '../roof/queries.ts';
import { crossesPlane } from '../roof-window/checks.ts';
import { roofWindowFrame } from '../roof-window/frame.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { middle } from './roof-windows.ts';
import type { CheckIssue } from './walls.ts';

function windowIssue(m: Model, o: SlabOpening): CheckIssue | null {
  const f = o.roofPlace && roofWindowFrame(m, o);
  if (!f || !o.roofPlace || !crossesPlane(m, f, o.roofPlace)) return null;
  return {
    kind: 'roofWindowPlane',
    wallIds: [o.id],
    at: middle(o),
    message:
      `Střešní okno ${o.fill?.tag ?? 'bez označení'} přesahuje přes hřeben, nároží nebo okraj roviny střechy – ` +
      'posuň ho nebo změň výšku spodní hrany',
  };
}

function dormerIssue(m: Model, d: Dormer): CheckIssue | null {
  const roof = findRoof(m, d.roofId);
  const why = roof && dormerGeometry(m, roof, d);
  if (typeof why !== 'string') return null;
  const hole = dormerPart(m, d, 'hole');
  const front = dormerPart(m, d, 'front');
  const mark = m.dormerTypes?.[d.settings.typeId]?.mark;
  return {
    kind: 'dormerPlace',
    wallIds: front ? [front.id] : [d.roofId],
    at: hole && 'hostIds' in hole ? middle(hole) : { x: 0, y: 0 },
    message: `${mark ? `Vikýř ${mark}` : 'Vikýř'} zůstal v původním tvaru. ${why}`,
  };
}

export function checkRoofPlaces(m: Model, storeyId?: Id): CheckIssue[] {
  const windows = allSlabOpenings(m).filter((o) => o.roofPlace && (!storeyId || o.storeyId === storeyId));
  const dormers = Object.values(m.dormers ?? {}).filter(
    (d) => !storeyId || m.elements[d.roofId]?.storeyId === storeyId,
  );
  return [...windows.map((o) => windowIssue(m, o)), ...dormers.map((d) => dormerIssue(m, d))].filter(
    (i) => i !== null,
  );
}

/** Co po změně střechy přestalo ležet ve své rovině (jen nově; příkazy okna a vikýře to říkají samy). */
export function roofPlaceNotes(before: Model, after: Model): string[] {
  const moved = (roofId: Id | undefined) =>
    !!roofId && !!before.elements[roofId] && before.elements[roofId] !== after.elements[roofId];
  const windows = allSlabOpenings(after)
    .filter((o) => o.roofPlace && moved(o.hostIds[0]))
    .filter((o) => {
      const was = before.slabOpenings[o.id];
      return !was || !windowIssue(before, was);
    })
    .map((o) => windowIssue(after, o)?.message);
  const dormers = Object.values(after.dormers ?? {})
    .filter((d) => moved(d.roofId))
    .filter((d) => {
      const was = before.dormers?.[d.id];
      return !was || !dormerIssue(before, was);
    })
    .map((d) => dormerIssue(after, d)?.message);
  return [...windows, ...dormers].filter((t) => t !== undefined);
}
