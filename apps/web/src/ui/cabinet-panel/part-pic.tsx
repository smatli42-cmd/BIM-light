// Dlaždice vlastních dílů nábytku (STAV-tvary-3d D): podnož stolu nebo podpěra police nakreslená z těles šablony
// ve výchozích mírách, nad ní deska nebo police. Nabízí šablony projektu a za nimi vzory knihovny.
import {
  evaluateDraft,
  libraryParts,
  PART_LIBRARY,
  partTemplates,
  takesOf,
  templateShapes,
  type CustomTemplate,
  type Model,
  type PartMount,
  type TemplateView,
  type Vec2,
} from '@bim-light/core';
import { Pic } from './draw.tsx';
import type { TileItem } from './fields.tsx';

const [W, H] = [76, 50];
/** Místo pro díl v obrázku pod deskou (body). */
const AREA = { x: 8, y: 10, w: 60, h: 36 };

/** Šablona dlaždice: z projektu, nebo vzor knihovny (klíč). */
const templateOf = (m: Model, id: string): CustomTemplate | null => {
  const own = m.itemTemplates[id];
  const lib = PART_LIBRARY[id];
  return own ?? (lib ? { ...lib.def, id: `lib:${id}` } : null);
};

/** Podnož přes celou šířku stolu je poznat zepředu, úzký rám a konzole z boku. */
const viewOf = (t: CustomTemplate): TemplateView => (takesOf(t).width ? 'front' : 'side');

export function PartPic({ m, id }: { m: Model; id: string }) {
  const t = templateOf(m, id);
  if (!t) return null;
  const view = viewOf(t);
  const shapes = templateShapes(evaluateDraft(t, {}, m.profiles).solids, view).filter((x) => !x.cut);
  const pts = shapes.flatMap((x) => x.polygons.flatMap((p) => p.outer));
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
  const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
  const k = Math.min(AREA.w / Math.max(x1 - x0, 1), AREA.h / Math.max(y1 - y0, 1));
  const left = AREA.x + (AREA.w - (x1 - x0) * k) / 2;
  const at = (q: Vec2) => `${(left + (q.x - x0) * k).toFixed(1)} ${(AREA.y + (y1 - q.y) * k).toFixed(1)}`;
  const ring = (r: readonly Vec2[]) => `M${r.map(at).join('L')}Z`;
  return (
    <Pic w={W} h={H}>
      <rect class="d-bok" x={left - 3} y={AREA.y - 4} width={(x1 - x0) * k + 6} height={4} />
      {shapes.map((x) => (
        <path
          key={x.solid}
          class="d-hlf"
          fill-rule="evenodd"
          d={x.polygons.flatMap((p) => [p.outer, ...p.holes].map(ring)).join('')}
        />
      ))}
    </Pic>
  );
}

export const PART_TILE = 'tpl:';

/** Dlaždice dílů `mount`: `tpl:<id šablony>` nebo `tpl:<klíč vzoru>`. */
export function partTiles(m: Model, mount: PartMount): TileItem<string>[] {
  const tile = (note?: string) => (t: { id: string; name: string }) => ({
    ...{ v: `${PART_TILE}${t.id}`, name: t.name, pic: <PartPic m={m} id={t.id} /> },
    ...(note && { note }),
  });
  return [...partTemplates(m, mount).map(tile()), ...libraryParts(m, mount).map(tile('vzor'))];
}
