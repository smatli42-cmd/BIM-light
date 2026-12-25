// Předměty na dílci při změně jeho hran (základ 25: hýbe se jen hrana): poloha předmětu se měří od rohu
// dílce, takže po posunu rohu dostane nové u, v a v půdorysu stojí. Výřezy předmětů dopočítá cutout/follow.ts.
import { itemsOnCabinet } from '../../cabinet/item-fittings.ts';
import { toLocal, toPlan } from '../../cabinet/frame.ts';
import type { Id } from '../../ids/index.ts';
import { faceFrame } from '../../item/face-frame.ts';
import { faceOf, isUpright } from '../../item/mount-types.ts';
import type { Model } from '../../model/types.ts';

/** Předměty na dílcích drží střed v půdorysu, i když se roh dílce posunul (u, v přepočtené). */
export function keepItemsInPlan(before: Model, after: Model, cabinetId: Id): Model {
  let m = after;
  for (const it of itemsOnCabinet(after, cabinetId)) {
    // Z polohy před změnou: opakovaný přepočet téže změny (tah hrany desky stolu) předmět neposune.
    const mount = faceOf(before.items[it.id] ?? it);
    if (!mount) continue;
    const [was, now] = [faceFrame(before, mount.host, mount.side), faceFrame(after, mount.host, mount.side)];
    if (!was || !now || (was.origin.x === now.origin.x && was.origin.y === now.origin.y)) continue;
    const l = toLocal(now, toPlan(was, mount.u, mount.v));
    m = {
      ...m,
      items: {
        ...m.items,
        [it.id]: { ...it, mount: { ...mount, u: l.x, v: isUpright(mount.side) ? mount.v : l.y } },
      },
    };
  }
  return m;
}
