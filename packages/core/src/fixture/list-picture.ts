// Značka zařizovacího předmětu ve výpisu a legendě (docs/navrh-zarizovaci-predmety, maketa Výpis): půdorysná značka
// kusu ve střední podrobnosti, zády nahoru. Čáry i barvy dává funkce grafiky, takže je stejná jako v půdorysu.
import { applianceLabel, itemFacts, itemPrimitive } from '../item/draw-view.ts';
import { itemShape } from '../item/frame.ts';
import { hasDryerOnTop } from '../item/stacked.ts';
import { itemPlanShapes, type FlatShape } from '../item/symbol.ts';
import type { Item, ItemShape } from '../item/types.ts';
import type { Drawing } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { NO_DIMS, type SchedulePictureSource } from '../schedule/picture.ts';
import { pictureView } from '../schedule/picture-view.ts';
import type { SchedulePicture } from '../schedule/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { isCornerItem, isDrainerSink } from './kind.ts';

/** Horní sušička nemá vlastní kus: její řádek nese id pračky s příponou. */
const DRYER_PART = '#susicka';
export const dryerPart = (id: Id): Id => `${id}${DRYER_PART}`;

interface Symbol {
  readonly it: Item;
  readonly s: ItemShape;
  readonly shapes: readonly FlatShape[];
  /** Levý a pravý kus nejsou totéž (rohová vana, sprcha, dřez s odkapem). */
  readonly flip: boolean;
  /** Který stroj z pračky a sušičky na sobě. */
  readonly part: 'both' | 'washer' | 'dryer';
}

function symbolOf(m: Model, rowId: Id): Symbol | null {
  const top = rowId.endsWith(DRYER_PART);
  const id = top ? rowId.slice(0, -DRYER_PART.length) : rowId;
  const it = m.items?.[id];
  const s = it ? itemShape(m, it) : null;
  if (!it || !s) return null;
  const flip = it.mirrored && (isCornerItem(m, it) || isDrainerSink(m, it));
  const part = top ? 'dryer' : hasDryerOnTop(m, it) ? 'washer' : 'both';
  return { it, s, shapes: itemPlanShapes(m, it, 'medium', s), flip, part };
}

function draw(m: Model, id: Id, p: SchedulePicture): Drawing | null {
  const x = symbolOf(m, id);
  if (!x) return null;
  const gx = resolveGraphics(m.display, pictureView(m), itemFacts(m, x.it));
  const { width, depth } = x.s;
  const at = (q: { x: number; y: number }) => ({ x: x.flip ? width - q.x : q.x, y: -q.y });
  // Výplně pod čarami jako v půdorysu.
  const order = [...x.shapes].sort((a, b) => Number(a.kind !== 'fill') - Number(b.kind !== 'fill'));
  const primitives = [
    ...order.flatMap((l) => itemPrimitive(l, gx, x.it.id, at)),
    ...applianceLabel(m, x.it, gx, at({ x: width / 2, y: depth / 2 }), { x: 1, y: 0 }, x.part),
  ];
  return primitives.length ? { scale: p.scale, primitives } : null;
}

/** Co je na značce vidět; míry vývodů a výšky ji nemění. */
function key(m: Model, id: Id): string {
  const x = symbolOf(m, id);
  if (!x) return '';
  const round = (_k: string, v: unknown) => (typeof v === 'number' ? Math.round(v) : v);
  return JSON.stringify([x.it.typeId, x.flip, x.part, x.shapes], round);
}

export const FIXTURE_PICTURE: SchedulePictureSource = {
  label: 'Značka',
  sides: [{ key: 'plan', label: 'shora' }],
  dims: [],
  // Vypnutá: starší výkaz i nový bez zadání zůstane bez obrázku.
  defaults: { on: false, scale: 50, dims: NO_DIMS, side: 'plan' },
  key,
  draw,
};
