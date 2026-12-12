// Přesun střešního okna běžnými příkazy otvoru (návrh střešních oken 3.7: slabOpening.move, výběr › Posun,
// kopie): příkazy posunou jen půdorysný obrys. Když se u nezměněné střechy obrys okna posunul a poloha
// v rovině zůstala, převede se posun v půdorysu na posun v rovině (po okapu a po spádnici) a nová výška
// spodní hrany – navázaný přepočet ho pak nevrátí.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { roofWindowFrame, sillFromT } from './frame.ts';
import { roofOpeningOutline } from './place.ts';

const center = (pts: readonly Vec2[]) => ({
  x: pts.reduce((s, p) => s + p.x, 0) / (pts.length || 1),
  y: pts.reduce((s, p) => s + p.y, 0) / (pts.length || 1),
});

/** Okno posunuté podle posunu obrysu (stejné, když se obrys neposunul). */
export function movedRoofOpening(before: Model, after: Model, o: SlabOpening): SlabOpening {
  const p = o.roofPlace;
  const prev = before.slabOpenings[o.id];
  const roofId = o.hostIds[0] ?? '';
  if (!p || before.elements[roofId] !== after.elements[roofId]) return o;
  if (prev && (prev.roofPlace !== p || prev.outline === o.outline)) return o;
  const f = roofWindowFrame(after, o);
  if (!f) return o;
  const ref = prev ? prev.outline : roofOpeningOutline(f, p);
  const [a, b] = [center(ref), center(o.outline)];
  const d = { x: b.x - a.x, y: b.y - a.y };
  if (Math.hypot(d.x, d.y) < 1e-6) return o;
  const t = p.t + dot(d, { x: f.v.x, y: f.v.y }) / (f.cos * f.cos);
  const place = {
    ...p,
    s: p.s + dot(d, { x: f.u.x, y: f.u.y }),
    t,
    sill: sillFromT(after, f, o.storeyId, t),
  };
  return { ...o, roofPlace: place };
}
