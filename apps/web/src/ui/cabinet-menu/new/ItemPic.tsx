// Obrázek předmětu na dlaždici přehledu: skutečná tělesa šablony ve výchozích mírách šikmo zepředu, stejně jako
// kreslené obrázky druhů (pics/oblique.ts); barvy a tloušťky drží třídy obrázků.
import {
  convexHull,
  fullParams,
  meshSilhouette,
  sourceOf,
  templateFor,
  type ItemBox,
  type ItemParams,
  type ItemShape,
  type Model,
  type Vec2,
} from '@bim-light/core';
import '../../../styles/cabinet-menu-pics.css';

const [W, H, PAD] = [76, 60, 4];
/** Hloubka v obrázku: posun doprava a nahoru na 1 mm do hloubky (jako pics/oblique.ts). */
const [DX, DY] = [0.42, 0.27];

type Face = { cls: string; rings: readonly (readonly Vec2[])[] };

/** Stěny jednoho tělesa v rovině obrázku (mm, y nahoru); y tělesa roste od zad k čelu. */
function faces(b: ItemBox, depth: number): Face[] {
  const at = (x: number, y: number, z: number): Vec2 => ({
    x: x + (depth - y) * DX,
    y: z + (depth - y) * DY,
  });
  if (b.mesh) {
    const view = {
      flat: (p: { x: number; y: number; z: number }) => at(p.x, p.y, p.z),
      depth: (p: { y: number }) => -p.y,
    };
    return meshSilhouette(b.mesh, view).map((g) => ({ cls: 'gf', rings: [g.outer, ...g.holes] }));
  }
  if (b.pieces?.length)
    return b.pieces.map((p) => ({
      ...{ cls: 'gf', rings: [convexHull([...p.a, ...p.b].map((q) => at(q.x, q.y, q.z)))] },
    }));
  const [x0, x1, y0, y1, z0, z1] = [b.x, b.x + b.dx, b.y, b.y + b.dy, b.z, b.z + b.dz];
  if (b.round) {
    const [cx, cy, r] = [(x0 + x1) / 2, (y0 + y1) / 2, b.dx / 2];
    const ring = (z: number) =>
      Array.from({ length: 24 }, (_, i) => {
        const a = (i * Math.PI) / 12;
        return at(cx + r * Math.cos(a), cy + r * Math.sin(a), z);
      });
    return [
      { cls: 'gf', rings: [convexHull([...ring(z0), ...ring(z1)])] },
      { cls: 'gt', rings: [ring(z1)] },
    ];
  }
  return [
    { cls: 'gt', rings: [[at(x0, y1, z1), at(x1, y1, z1), at(x1, y0, z1), at(x0, y0, z1)]] },
    { cls: 'gs', rings: [[at(x1, y1, z0), at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1)]] },
    { cls: 'gf', rings: [[at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)]] },
  ];
}

/** Odzadu dopředu, zdola nahoru a zleva doprava. */
const order = (a: ItemBox, b: ItemBox) => a.y + a.dy - (b.y + b.dy) || a.z - b.z || a.x - b.x;

function drawn(shape: ItemShape): Face[] {
  const boxes = shape.boxes.filter((b) => b.dz > 0 && !b.inside && !b.layer);
  return [...boxes].sort(order).flatMap((b) => faces(b, shape.depth));
}

const cache = new WeakMap<object, Map<string, readonly Face[]>>();

/** Tvary podle šablony a mír; počítají se jednou (panel se překresluje při každém pohybu). */
function facesOf(m: Model, template: string, params: ItemParams): readonly Face[] {
  const source = sourceOf(m, template);
  if (!source) return [];
  const t = templateFor(m, source);
  const owner = 'custom' in source ? (m.itemTemplates[source.custom] ?? t) : t;
  const have = cache.get(owner) ?? new Map<string, readonly Face[]>();
  cache.set(owner, have);
  const key = JSON.stringify(params);
  const old = have.get(key);
  if (old) return old;
  const made = drawn(t.build(fullParams(t, params)));
  have.set(key, made);
  return made;
}

export function ItemPic({ m, template, params = {} }: { m: Model; template: string; params?: ItemParams }) {
  const all = facesOf(m, template, params);
  const pts = all.flatMap((f) => f.rings.flat());
  if (!pts.length) return <svg class="cm-pic plain" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" />;
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
  const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
  const k = Math.min((W - 2 * PAD) / Math.max(x1 - x0, 1), (H - 2 * PAD) / Math.max(y1 - y0, 1));
  const [left, top] = [(W - (x1 - x0) * k) / 2, (H - (y1 - y0) * k) / 2];
  const at = (p: Vec2) => `${(left + (p.x - x0) * k).toFixed(1)} ${(top + (y1 - p.y) * k).toFixed(1)}`;
  return (
    <svg class="cm-pic plain" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {all.map((f, i) => (
        <path
          key={i}
          class={f.cls}
          fill-rule="evenodd"
          d={f.rings.map((r) => `M${r.map(at).join('L')}Z`).join('')}
        />
      ))}
    </svg>
  );
}
