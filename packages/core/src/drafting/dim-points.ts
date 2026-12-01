// Body a hrany 2D kresby pro kóty (připomínka uživatele 2026-12-01: kóty na čarách jako všude jinde).
// Body = úchyty tvaru (konce, vrcholy, střed oblouku a kružnice), hrany = úseky tvaru (úsečka i oblouk –
// u oblouku poloměr, průměr, délka a tětiva jako u obloukové stěny). Kóta odkazuje index, ne souřadnici.
import type { Path, Vec2 } from '../geometry/index.ts';
import { shapeSegments } from './path.ts';
import { shapeVertices } from './transform.ts';
import type { DraftItem } from './types.ts';

export const draftDimPoints = (d: DraftItem): Vec2[] => shapeVertices(d.shape);
export const draftDimEdges = (d: DraftItem): Path[] => shapeSegments(d.shape);
