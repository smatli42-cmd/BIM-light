// Souhrn atiky a oplechování pro dotaz AI a info box (STAV-plocha-strecha P2, akceptační list 1–3): nastavení
// oplechování, výšky plechu, střechy, jejichž je stěna atikou (výška koruny nad povrchem, vytažení
// hydroizolace, pochozí), a nálezy kontroly u této stěny.
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { checkParapets } from './check.ts';
import { copingShape } from './coping.ts';
import { membraneLayer, slabUpturn, slabWalkable, wallParapetEdges } from './find.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Atika u každé střechy: nejnižší výška koruny nad povrchem (mm) přes hrany té střechy. */
function parapets(model: Model, wall: Wall) {
  const bySlab = new Map<string, number>();
  for (const e of wallParapetEdges(model, wall.id))
    bySlab.set(e.slab.id, Math.min(bySlab.get(e.slab.id) ?? Infinity, e.wallTop - e.surfaceTop));
  return [...bySlab].map(([slabId, above]) => {
    const slab = model.elements[slabId];
    const ok = slab?.category === 'slab';
    return {
      slabId,
      aboveSurface: r1(above),
      upturn: ok ? slabUpturn(model, slab) : null,
      membrane: ok ? membraneLayer(model, slab) >= 0 : false,
      walkable: ok ? slabWalkable(model, slab) : false,
    };
  });
}

export function wallCopingReport(model: Model, wall: Wall) {
  const s = copingShape(model, wall);
  const c = wall.coping ?? null;
  return {
    wallId: wall.id,
    coping: c,
    material: c ? (model.materials[c.materialId]?.name ?? null) : null,
    /** Vršek stěny a výšky hran plechu nad ±0,000 (mm); null = bez oplechování. */
    wallTop: r1(wallHeight(model, wall).top),
    outerTop: s?.outerTop ?? null,
    innerTop: s?.innerTop ?? null,
    /** Proč stěna oplechování nemá, i když ho má zadané (oblouk, obrys, vršek pod střechou). */
    problem: c && !s ? 'oplechování umí jen přímá stěna s rovným vrškem' : null,
    parapet: parapets(model, wall),
    issues: checkParapets(model).filter((i) => i.wallIds.includes(wall.id)),
  };
}
