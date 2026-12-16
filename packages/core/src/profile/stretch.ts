// Řídicí délková kóta v bloku profilu (ED5, STAV-editor-2d Rozhodl Code 53; A3a „70 → 60, drážka zůstane“):
// nové číslo tvar protáhne jako Revit / Archicad Stretch – posune se celá strana za středem kóty (všechny
// body kresby bloku od středu dál), druhá strana stojí. Bod vložení se nehýbe: pohne se strana, na které
// není (leží-li přesně na středu, strana druhého konce kóty). Převrácení tvaru se odmítne.
import { stretchShapeWhere } from '../drafting/ops/reshape.ts';
import { shapeVertices } from '../drafting/transform.ts';
import { dist, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { outlineShapes } from './from-drafts.ts';

const EPS = 1e-6;

/**
 * Model s kresbou bloku protaženou tak, aby vzdálenost bodů `a`–`b` ve směru `dir` (jednotkový; chybí = směr
 * a → b) byla `value`. Text = důvod odmítnutí.
 */
export function profileStretch(
  m: Model,
  blockId: Id,
  a: Vec2,
  b: Vec2,
  value: number,
  dir?: Vec2,
): Model | string {
  const u = dir ?? mul(sub(b, a), 1 / (dist(a, b) || 1));
  const now = dot(sub(b, a), u);
  if (Math.abs(now) < 0.1) return 'Kóta má nulový rozměr – smaž ji a okótuj jiné body';
  if (!(value > 0)) return 'Rozměr musí být kladný';
  const mid = (dot(a, u) + dot(b, u)) / 2;
  const base = m.blocks[blockId]?.base;
  const baseSide = base ? dot(base, u) - mid : 0;
  // Strana konce b (side 1) nebo a (side −1); bod vložení stojí.
  const side = Math.abs(baseSide) > EPS && Math.sign(baseSide) === Math.sign(now) ? -1 : 1;
  const sign = Math.sign(now) * side;
  const delta = (value - Math.abs(now)) * side;
  const inside = (p: Vec2) => (dot(p, u) - mid) * sign >= -EPS;
  const items = paperDrafts(m, 'block', blockId);
  // Převrácení hlídá jen obrys (čáry, oblouky, kružnice, křivky) – kóty a texty vedle tvaru ne.
  const coords = outlineShapes(items)
    .flatMap((sh) => shapeVertices(sh))
    .map((p) => (dot(p, u) - mid) * sign);
  const moved = coords.filter((x) => x >= -EPS);
  const fixed = coords.filter((x) => x < -EPS);
  if (Math.min(...moved) + delta * side <= Math.max(-Infinity, ...fixed) + EPS)
    return 'Nový rozměr je menší než části tvaru mezi konci kóty – tvar by se převrátil';
  const drafts = { ...m.drafts };
  for (const d of items) {
    const shape = stretchShapeWhere(d.shape, inside, mul(u, delta * Math.sign(now)));
    if (!shape) continue;
    if (d.locked) return '2D kresba je zamčená – kóta ji neprotáhne';
    drafts[d.id] = { ...d, shape };
  }
  return { ...m, drafts };
}
