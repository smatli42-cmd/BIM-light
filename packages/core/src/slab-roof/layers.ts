// Společné vrstvy stropu a střechy (pokyn uživatele 2026-12-01): obě skladby se porovnají odspodu (SDK,
// parozábrana, krokve s izolací…), dokud mají vrstvy stejný materiál (nebo materiál stejného jména –
// kopie z knihovny). Společné vrstvy přejdou ze stropu plynule do střechy (v řezu bez dělicí čáry, stejný
// materiál se slije, wall/cut-lines.ts); zbylé vrstvy střechy (pojistná hydroizolace, laťování, krytina)
// pokračují nad stropem k hřebeni a do štítu. Rozhodl Code, STAV-strechy.md.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import type { Slab } from '../slab/types.ts';
import type { WallLayer } from '../wall-type/types.ts';

/** Vrstvy skladby desky odspodu. */
export function slabLayers(model: Model, slab: Slab): readonly WallLayer[] {
  const t = model.slabTypes[slab.typeId];
  return (t && model.compositions[t.compositionId]?.layers) || [];
}

function sameMaterial(model: Model, a: Id, b: Id): boolean {
  if (a === b) return true;
  const [ma, mb] = [model.materials[a], model.materials[b]];
  return !!ma && !!mb && ma.name.trim().toLowerCase() === mb.name.trim().toLowerCase();
}

/** Počet společných vrstev odspodu (0 = strop se jen ořízne ke spodnímu líci střechy). */
export function sharedLayerCount(model: Model, slab: Slab, roof: Roof): number {
  const a = slabLayers(model, slab);
  const b = roofLayers(model, roof);
  let k = 0;
  for (; k < Math.min(a.length, b.length); k++) {
    const [x, y] = [a[k], b[k]];
    if (!x || !y || !sameMaterial(model, x.materialId, y.materialId)) break;
  }
  return k;
}
