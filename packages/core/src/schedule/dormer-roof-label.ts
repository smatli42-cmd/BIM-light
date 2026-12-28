// Střecha vikýře ve výkazu (nález z praxe 2026-12-28): má často stejný typ i číslo roviny jako hlavní střecha,
// proto se ke značce dopíše, že jde o vikýř a který. Jen text řádku, v datech se nic neukládá.
import type { Id } from '../ids/index.ts';
import { polygonsTouch } from '../geometry/polygon-touch.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { roofHoles } from '../roof/holes.ts';
import { roofGeometry } from '../roof/planes.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';

/** Značka typu vikýře, ke kterému střecha patří; '' = vikýř odpojený na běžné prvky, null = střecha vikýř není. */
function dormerMark(m: Model, r: Roof): string | null {
  const d = r.generator && m.dormers?.[r.generator.generatorId];
  if (d) return m.dormerTypes?.[d.settings.typeId]?.mark ?? '';
  // Odpojený vikýř: střecha napojená na jinou, ve které je pod ní otvor (přístavek napojený na střechu ho nemá).
  const holes = r.joinRoof ? roofHoles(m, r.joinRoof.roofId) : [];
  if (!holes.length) return null;
  const planes = roofGeometry(m, r).planes;
  return planes.some((p) => holes.some((h) => polygonsTouch(p.polygon, h))) ? '' : null;
}

const labels = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, string> => {
    const found = allRoofs(m).flatMap((r) => {
      const mark = dormerMark(m, r);
      return mark === null ? [] : [{ id: r.id, mark }];
    });
    const out = new Map<Id, string>();
    for (const mark of new Set(found.map((f) => f.mark))) {
      const same = found.filter((f) => f.mark === mark);
      same.forEach((f, i) => {
        const which = mark && same.length > 1 ? `${mark} č. ${i + 1}` : mark || `${i + 1}`;
        out.set(f.id, `vikýř ${which}`);
      });
    }
    return out;
  },
);

/** Značka střechy do výkazu: „R1“, u vikýře „R1, vikýř V1“. */
export function roofScheduleMark(m: Model, r: Roof): string {
  const mark = m.roofTypes[r.typeId]?.mark ?? '';
  return [mark, labels(m).get(r.id)].filter(Boolean).join(', ');
}
