// Mapa okna Ochrany a omezení (maketa OM1): snímek a parcely, které už v projektu jsou, a místo, na které se seznam ptá.
// Nic nestahuje.
import type { AskedPlace, JtskPoint, Model, SiteImage } from '@bim-light/core';
import { mapPath, useMapSize } from './AddMap.tsx';
import { NorthArrow } from './SiteWindowView.tsx';

/** Měřítko makety (px na metr): malý snímek ho zvětší, ať vyplní mapu, velký pozemek zmenší, ať je vidět celý. */
const SCALE = 2.05;

/** Nejmenší měřítko, při kterém snímek pokryje celou mapu se středem `at`. */
function covering({ box }: SiteImage, [e, n]: JtskPoint, w: number, h: number): number {
  const [dx, dy] = [Math.min(e - box.x0, box.x1 - e), Math.min(n - box.y0, box.y1 - n)];
  return dx > 0 && dy > 0 ? Math.max(w / 2 / dx, h / 2 / dy) : SCALE;
}

export function LimitsMap({ m, place }: { m: Model; place: AskedPlace | null }) {
  const { box, size } = useMapSize();
  const [width, height] = size;
  const site = m.site;
  const images = (site?.images ?? []).filter((i) => i.data && !i.kind);
  if (!place || (!images.length && !site?.parcels.length))
    return (
      <div class="tw-map" ref={box} data-testid="limits-map">
        <div class="tw-map-empty">
          <p>V projektu není snímek ani parcely okolí. Přidáš je v info boxu situace: Podklady › Přidat.</p>
        </div>
      </div>
    );
  const [e0, n0] = place.at;
  const far = Math.max(...place.rings.flat().map(([e, n]) => Math.max(Math.abs(e - e0), Math.abs(n - n0))));
  const cover = Math.min(...images.map((i) => covering(i, place.at, width, height)));
  const k = Math.min(
    images.length ? Math.max(SCALE, cover) : SCALE,
    (Math.min(width, height) * 0.4) / Math.max(far, 1),
  );
  const px = ([e, n]: JtskPoint) => [(e - e0) * k + width / 2, height / 2 - (n - n0) * k] as const;
  const lines = (site?.parcels ?? []).flatMap((p) => p.rings.map((r) => mapPath(r.map(px)))).join('');
  const cuzk = images.some((i) => i.origin === 'cuzk') || site?.parcels.some((p) => p.origin === 'cuzk');
  return (
    <div class="tw-map" ref={box} data-testid="limits-map">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {images.map((i) => {
          const [x, y] = px([i.box.x0, i.box.y1]);
          const [w, h] = [(i.box.x1 - i.box.x0) * k, (i.box.y1 - i.box.y0) * k];
          return (
            <image key={i.id} class="sp-limit-photo" href={i.data} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
          );
        })}
        <path class="tw-parcel-halo" d={lines} />
        <path class="tw-parcel" d={lines} />
        <path class="sp-limit-place" d={place.rings.map((r) => mapPath(r.map(px))).join('')} />
        <NorthArrow x={width - 30} y={46} />
      </svg>
      {cuzk && <div class="tw-credit">Mapa: © ČÚZK, CC BY 4.0</div>}
    </div>
  );
} // prettier-ignore
