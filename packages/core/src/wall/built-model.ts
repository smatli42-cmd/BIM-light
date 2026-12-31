// Model pro výpočty tvaru stěn (fronta 11-2): kóta, nábytek, místnost ani popiska tvar ani výšku stěny nemění,
// výsledek předchozího modelu proto platí dál. Co výpočty nečtou, hlídá test (built-model.test.ts).
import { boxedBuild, hasBoxes } from '../beam-box/plain.ts';
import { NOT_BUILT, ROOM_PARTS, sameParts } from '../memo/model-parts.ts';
import { isLevelled } from './band-model.ts';

/** Dřívější model se stejnou stavbou (podle něj se drží výška a geometrie stěn), jinak model sám. */
export const builtModel = sameParts([...NOT_BUILT, ...ROOM_PARTS], (m) =>
  // Kaslík na trám upraví střechu podle podhledu vedle sebe: s ním stavba závisí i na místnostech a podhledech.
  hasBoxes(m) ? boxedBuild(m) : isLevelled(m),
);
