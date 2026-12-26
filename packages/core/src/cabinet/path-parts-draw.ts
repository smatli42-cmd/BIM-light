// Ohýbané desky a lamely v půdorysu (atyp A3d, navrh-atyp-a3d kap. 5, Rozhodl Code 8): deska pásem mezi líci
// po kusech (spoj kusů v tečném bodě = hranice pásů), lamelový obklad jako dílce: kde se kreslí dílce jednotlivě
// (Studie, podrobná) každá lamela průřezem a podklad pásem, kde skříň obrysem (střední) obal s lícem lamel. Pera z položek
// kresby `cabinet.boards`, `cabinet.slatsOutline`, `cabinet.slats` (funkce grafiky, žádné pevné pero).
import type { Primitive } from '../drawing/primitives.ts';
import { offsetBulgePath } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { bentPieceFaces, bandRing } from './path-parts-solids.ts';
import { toPlan, type CabinetFrame } from './frame.ts';
import { backingBand, slatLayoutOf, slatRings, slatSection } from './slat-clad.ts';
import type { Cabinet } from './types.ts';

type Stroke = NonNullable<ReturnType<ElementGraphics['item']>>['stroke'];

export function drawPathPartsPlan(m: Model, c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  if (!c.bentBoards?.length && !c.slatClads?.length) return [];
  const line = (pts: readonly Vec2[], role: string, stroke: Stroke): Primitive => ({
    kind: 'line',
    points: pts.map((q) => toPlan(f, q.x, q.y)),
    closed: true,
    stroke,
    source: { elementId: c.id, role },
  });
  const boards = gx.item('cabinet.boards')?.stroke;
  const bent = !boards
    ? []
    : (c.bentBoards ?? []).flatMap((b) =>
        bentPieceFaces(c, b).map((x) =>
          line(bandRing(x.outer, x.inner), `ohýbaná deska ${b.id}:${x.piece.index}`, boards),
        ),
      );
  // Položky kresby: obal obkladu a jednotlivé lamely – rozhoduje styl, ne generátor.
  const outline = gx.item('cabinet.slatsOutline')?.stroke;
  const each = gx.item('cabinet.slats')?.stroke;
  const slats = (c.slatClads ?? []).flatMap((s) => {
    const r = slatLayoutOf(m, c, s);
    const prof = m.profiles[s.profileId];
    if (!r || !prof || !r.positions.length) return [];
    const role = `lamely ${s.id}`;
    const band = backingBand(r, s);
    const sec = slatSection(prof);
    const a = band?.a ?? r.host;
    const front = offsetBulgePath(a, -((s.backing?.thickness ?? 0) + sec.depth));
    return [
      ...(outline ? [line(bandRing(a, front), role, outline)] : []),
      ...(each && band ? [line(bandRing(band.a, band.b), `${role}:podklad`, each)] : []),
      ...(each ? slatRings(r, sec.ring).map((ring) => line(ring, role, each)) : []),
      ...(each && gx.item('cabinet.hardware')
        ? (sec.hollow?.holes ?? []).flatMap((h) => slatRings(r, h).map((ring) => line(ring, role, each)))
        : []),
    ];
  });
  return [...bent, ...slats];
}
