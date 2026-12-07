// Náhled typu úpravy povrchu v okně typů (prvky stavby 9): výsek plochy 2,4 × 1,6 m (podlaha a podhled
// 2,4 × 2,4 m) v barvě materiálu se spárořezem z jádra (tileLayout – stejný výpočet jako půdorys, 3D
// a výkres obkladu), takže je vidět formát, spára, vazba i natočení. Barvy jsou data typu a materiálu.
import {
  COVERING_KIND_LABELS,
  layoutTile,
  materialFill,
  rect,
  tileLayout,
  TILE_ALIGN_LABELS,
  TILE_BOND_LABELS,
  type CoveringType,
  type Model,
} from '@bim-light/core';

const FLAT = new Set(['floor-tiles', 'flooring', 'ceiling']);

function describe(t: CoveringType): string {
  const kind = COVERING_KIND_LABELS[t.kind];
  if (!t.tile) return `${kind}, bez formátu`;
  const f = t.tile;
  const rot = f.rotation ? `, natočení ${f.rotation}°` : '';
  const grid = t.kind === 'ceiling' ? `rastr ${f.width} × ${f.height}, profil ${f.joint}` : '';
  const tile = grid || `${f.width} × ${f.height}, spára ${f.joint}`;
  return `${kind} ${tile} mm, ${TILE_BOND_LABELS[f.bond ?? 'stack']}${rot}`;
}

export function CoveringTypePreview({ m, t }: { m: Model; t: CoveringType }) {
  const w = 2400;
  const h = FLAT.has(t.kind) ? 2400 : 1600;
  const mat = t.materialId ? m.materials[t.materialId] : undefined;
  const fill = mat ? materialFill(mat) : 'none';
  const tile = layoutTile(t);
  const joints = tile
    ? tileLayout([{ outer: rect(0, 0, w, h), holes: [] }], tile, { x: 0, y: 0 }).joints
    : [];
  const stroke = t.tile?.jointColor ?? 'none';
  const width = Math.max(4, Math.min(t.tile?.joint ?? 0, 30));
  return (
    <div class="te-preview" data-testid="covering-type-preview">
      <svg viewBox={`-40 -40 ${w + 80} ${h + 80}`} class="ct-svg">
        <rect x={0} y={0} width={w} height={h} fill={fill} class="ct-area" />
        {joints.map((s, i) => (
          <line
            key={i}
            x1={s.a.x}
            y1={h - s.a.y}
            x2={s.b.x}
            y2={h - s.b.y}
            stroke={stroke}
            stroke-width={width}
          />
        ))}
      </svg>
      <p data-testid="covering-type-summary">{describe(t)}</p>
      <p class="muted">
        Výsek {w / 1000} × {h / 1000} m{t.tile ? ` · zarovnání ${TILE_ALIGN_LABELS[t.tile.align]}` : ''}
      </p>
    </div>
  );
}
