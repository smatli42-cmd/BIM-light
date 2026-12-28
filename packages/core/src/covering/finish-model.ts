// Model pro plochy povrchů a spárořez (fronta 27-2): kóta, popiska, pohled, výkres ani nábytek je nemění, výsledek
// předchozího modelu proto platí dál. Na místnostech, úpravách a podhledech závisí, ty se porovnávají. Co výpočty
// nečtou, hlídá test (finish-model.test.ts).
import { NOT_BUILT, sameParts } from '../memo/model-parts.ts';
import { isLevelled } from '../wall/band-model.ts';

/** Dřívější model se stejnou stavbou a povrchy (podle něj se drží plochy), jinak model sám. */
export const finishModel = sameParts(NOT_BUILT, (m) => isLevelled(m));
